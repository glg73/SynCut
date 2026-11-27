function Syncuts_result(ok, code, message, data) {
    return JSON.stringify({ ok: ok, code: code, message: message, data: data || {} });
}

function Syncuts_getTrackCount() {
    if (!app || !app.project || !app.project.activeSequence) return 0;
    var tracks = app.project.activeSequence.videoTracks;
    if (!tracks) return 0;
    if (typeof tracks.numTracks === "number") return tracks.numTracks;
    if (typeof tracks.numItems === "number") return tracks.numItems;
    if (typeof tracks.length === "number") return tracks.length;
    return 0;
}

function Syncuts_getSelectedVideoTracks() {
    var selected = [];
    if (!app || !app.project || !app.project.activeSequence) return selected;
    var tracks = app.project.activeSequence.videoTracks;
    var count = Syncuts_getTrackCount();
    for (var i = 0; i < count; i++) {
        var track = tracks[i];
        if (track && typeof track.isTargeted === "function" && track.isTargeted()) selected.push(i);
    }
    if (selected.length) return selected;
    if (!app.enableQE) return selected;
    app.enableQE();
    if (typeof qe === "undefined" || !qe.project) return selected;
    var qeseq = qe.project.getActiveSequence();
    if (!qeseq) return selected;
    for (var j = 0; j < qeseq.numVideoTracks; j++) {
        var qetrack = qeseq.getVideoTrackAt(j);
        if (qetrack && typeof qetrack.isTargeted === "function" && qetrack.isTargeted()) selected.push(j);
    }
    return selected;
}

function Syncuts_getVideoTracksInfo() {
    if (!app || !app.project || !app.project.activeSequence) return Syncuts_result(false, "NO_SEQUENCE", "Apri una sequenza attiva in Premiere.");
    var tracks = [];
    var count = Syncuts_getTrackCount();
    for (var i = 0; i < count; i++) {
        var track = app.project.activeSequence.videoTracks[i];
        tracks.push({ index: i, name: (track && track.name) ? track.name : "V" + (i + 1), locked: !!(track && track.isLocked && track.isLocked()) });
    }
    return Syncuts_result(true, "OK", "", { tracks: tracks });
}

function Syncuts_collectCuts(trackIndex) {
    var seq = app.project.activeSequence;
    var track = seq.videoTracks[trackIndex];
    if (!track) return null;
    var cuts = {};
    for (var i = 0; i < track.clips.numItems; i++) {
        var clip = track.clips[i];
        if (clip && clip.start) cuts[String(clip.start.ticks)] = true;
        if (clip && clip.end) cuts[String(clip.end.ticks)] = true;
    }
    var out = [];
    for (var tick in cuts) out.push(String(tick));
    out.sort(function (a, b) {
        if (a.length !== b.length) return a.length - b.length;
        return a === b ? 0 : (a < b ? -1 : 1);
    });
    return out;
}

function Syncuts_getFps() {
    try {
        var seq = app.project.activeSequence;
        var settings = seq && seq.getSettings && seq.getSettings();
        if (settings && settings.videoFrameRate) {
            var frameRate = settings.videoFrameRate;
            if (typeof frameRate === "number") return frameRate;
            if (frameRate.numerator && frameRate.denominator) return frameRate.numerator / frameRate.denominator;
        }
    } catch (e) {}
    return 25;
}

function Syncuts_ticksToTimecode(ticks, fps) {
    var TICKS_PER_SECOND = 254016000000;
    var seconds = Number(ticks) / TICKS_PER_SECOND;
    var nominalFps = Math.max(1, Math.round(fps || 25));
    var totalFrames = Math.max(0, Math.floor(seconds * (fps || 25) + 0.0000001));
    var frames = totalFrames % nominalFps;
    var totalSeconds = Math.floor(totalFrames / (fps || 25));
    var sec = totalSeconds % 60;
    var min = Math.floor(totalSeconds / 60) % 60;
    var hour = Math.floor(totalSeconds / 3600);
    function pad(value) { return (value < 10 ? "0" : "") + value; }
    return pad(hour) + ":" + pad(min) + ":" + pad(sec) + ":" + pad(frames);
}

function Syncuts_countClips(track) {
    return track && track.clips && typeof track.clips.numItems === "number" ? track.clips.numItems : -1;
}

function Syncuts_razor(trackIndex, cuts) {
    var seq = app.project.activeSequence;
    var track = seq.videoTracks[trackIndex];
    if (!track) return Syncuts_result(false, "NO_TRACK", "La traccia selezionata non esiste.");
    if (track.isLocked && track.isLocked()) return Syncuts_result(false, "DEST_LOCKED", "Sblocca la traccia di destinazione.");
    if (Syncuts_countClips(track) === 0) return Syncuts_result(false, "DEST_EMPTY", "La traccia di destinazione è vuota.");
    if (!cuts.length) return Syncuts_result(false, "NO_CUTS", "La traccia sorgente non contiene clip.");

    var before = Syncuts_countClips(track);
    if (typeof track.razor === "function") {
        for (var i = 0; i < cuts.length; i++) {
            var time = new Time();
            time.ticks = String(cuts[i]);
            track.razor(time);
        }
        var afterDirect = Syncuts_countClips(track);
        return Syncuts_result(true, "OK", "", { requested: cuts.length, created: Math.max(0, afterDirect - before), method: "track" });
    }

    if (!app.enableQE) return Syncuts_result(false, "NO_RAZOR", "Questa versione di Premiere non espone il comando di taglio richiesto.");
    app.enableQE();
    if (typeof qe === "undefined" || !qe.project) return Syncuts_result(false, "NO_QE", "Impossibile attivare il motore QE di Premiere.");
    var qeseq = qe.project.getActiveSequence();
    var qetrack = qeseq && qeseq.getVideoTrackAt(trackIndex);
    if (!qetrack || typeof qetrack.razor !== "function") return Syncuts_result(false, "NO_RAZOR", "Questa versione di Premiere non espone il comando di taglio richiesto.");

    var applied = 0;
    var errors = 0;
    var fps = Syncuts_getFps();
    for (var j = 0; j < cuts.length; j++) {
        try {
            var response = qetrack.razor(Syncuts_ticksToTimecode(cuts[j], fps));
            if (response !== false) applied++;
        } catch (e1) {
            errors++;
        }
    }
    var afterQE = Syncuts_countClips(track);
    if (errors === cuts.length) return Syncuts_result(false, "RAZOR_FAILED", "Premiere ha rifiutato tutti i punti di taglio.", { requested: cuts.length });
    return Syncuts_result(true, "OK", "", { requested: cuts.length, applied: applied, errors: errors, created: Math.max(0, afterQE - before), method: "qe" });
}

function Syncuts_runWithTracks(sourceIndexes, destinationIndex) {
    try {
        if (!app || !app.project || !app.project.activeSequence) return Syncuts_result(false, "NO_SEQUENCE", "Apri una sequenza attiva in Premiere.");
        var count = Syncuts_getTrackCount();
        var rawSources = typeof sourceIndexes === "number" ? [sourceIndexes] : sourceIndexes;
        if (typeof rawSources === "string") rawSources = rawSources.split(",");
        if (!rawSources || !rawSources.length) return Syncuts_result(false, "NO_SOURCES", "Aggiungi almeno una traccia sorgente.");
        if (destinationIndex < 0 || destinationIndex >= count) return Syncuts_result(false, "INVALID_TRACK", "Seleziona una traccia di destinazione valida.");

        var unique = {};
        var merged = {};
        var sourceCount = 0;
        for (var i = 0; i < rawSources.length; i++) {
            var sourceIndex = Number(rawSources[i]);
            if (sourceIndex < 0 || sourceIndex >= count || Math.floor(sourceIndex) !== sourceIndex) return Syncuts_result(false, "INVALID_TRACK", "Seleziona una traccia sorgente valida.");
            if (sourceIndex === destinationIndex) return Syncuts_result(false, "SAME_TRACK", "Una sorgente non può coincidere con la destinazione.");
            if (unique[sourceIndex]) continue;
            unique[sourceIndex] = true;
            var sourceCuts = Syncuts_collectCuts(sourceIndex);
            if (!sourceCuts) return Syncuts_result(false, "NO_TRACK", "Una traccia sorgente non esiste.");
            sourceCount++;
            for (var j = 0; j < sourceCuts.length; j++) merged[String(sourceCuts[j])] = true;
        }

        var cuts = [];
        for (var tick in merged) cuts.push(String(tick));
        cuts.sort(function (a, b) {
            if (a.length !== b.length) return a.length - b.length;
            return a === b ? 0 : (a < b ? -1 : 1);
        });
        if (!cuts.length) return Syncuts_result(false, "NO_CUTS", "Le tracce sorgente non contengono clip.");
        var result = JSON.parse(Syncuts_razor(destinationIndex, cuts));
        if (result && result.data) result.data.sources = sourceCount;
        return JSON.stringify(result);
    } catch (e) {
        return Syncuts_result(false, "ERROR", e.toString());
    }
}

function Syncuts_runFromSelection() {
    try {
        var selected = Syncuts_getSelectedVideoTracks();
        if (selected.length < 2) return Syncuts_result(false, "SELECT_TRACKS", "Seleziona almeno una sorgente e una destinazione.");
        var destinationIndex = selected[selected.length - 1];
        selected.pop();
        return Syncuts_runWithTracks(selected, destinationIndex);
    } catch (e) {
        return Syncuts_result(false, "ERROR", e.toString());
    }
}
