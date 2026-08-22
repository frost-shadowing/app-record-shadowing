import React, { useEffect, useRef, useState } from "react";

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function getSupportedMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function getMicrophoneErrorMessage(error) {
  switch (error?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "マイクへのアクセスが拒否されています。Windows の [設定] > [プライバシーとセキュリティ] > [マイク] で、このアプリまたはデスクトップ アプリのマイクアクセスを許可してください。ブラウザで開いている場合は、アドレスバーのマイク許可もオンにしてください。";
    case "NotFoundError":
      return "利用できるマイクが見つかりません。マイクを接続し、Windows のサウンド設定で入力デバイスとして選択してください。";
    case "NotReadableError":
      return "選択中のマイクを開けませんでした。下の入力デバイスから別のマイクを選んでください。どのマイクでも失敗する場合は、Teams、Zoom、録音アプリを閉じ、Windows の [サウンド] > [入力] > [デバイスのプロパティ] > [追加のデバイスのプロパティ] > [詳細] でアプリの排他制御をオフにしてください。";
    case "OverconstrainedError":
      return "選択したマイクでは録音を開始できません。Windows のサウンド設定で別の入力デバイスを選択してください。";
    default:
      return "マイクを開始できませんでした。Windows のマイク設定と、ブラウザまたはアプリのマイク許可を確認してください。";
  }
}

function parseSubtitleTimestamp(value) {
  const parts = value.trim().replace(",", ".").split(":");
  if (parts.length < 2 || parts.length > 3) return Number.NaN;

  const seconds = Number(parts.pop());
  const minutes = Number(parts.pop());
  const hours = parts.length === 1 ? Number(parts.pop()) : 0;
  if (![hours, minutes, seconds].every(Number.isFinite)) return Number.NaN;

  return (hours * 3600) + (minutes * 60) + seconds;
}

function parseSubtitles(content, fileName) {
  const isTimedFormat = fileName?.match(/\.(srt|vtt)$/i);
  if (!isTimedFormat) {
    const cleanedContent = content.replace(/^\uFEFF/, "").trim();
    if (!cleanedContent) {
      throw new Error("ファイルが空です。");
    }
    return { type: "text", content: cleanedContent };
  }

  const blocks = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  const cues = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    const timeLineIndex = lines.findIndex((line) => line.includes("-->"));
    if (timeLineIndex === -1) continue;

    const [startText, endText] = lines[timeLineIndex].split("-->").map((value) => value.trim().split(/\s+/)[0]);
    const start = parseSubtitleTimestamp(startText);
    const end = parseSubtitleTimestamp(endText);
    const text = lines.slice(timeLineIndex + 1).join("\n").replace(/<[^>]+>/g, "").trim();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && text) {
      cues.push({ start, end, text });
    }
  }

  if (cues.length === 0) {
    throw new Error("有効な字幕キューが見つかりません。");
  }

  return { type: "timed", cues };
}

export default function ShadowingApp() {
  const sourceVideoRef = useRef(null);
  const recordingAudioRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const sourceUrlRef = useRef("");
  const recordingUrlRef = useRef("");
  const chunksRef = useRef([]);
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [recordingUrl, setRecordingUrl] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [sourceDuration, setSourceDuration] = useState(0);
  const [sourceCurrentTime, setSourceCurrentTime] = useState(0);
  const [subtitleData, setSubtitleData] = useState(null);
  const [subtitleName, setSubtitleName] = useState("");
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [microphones, setMicrophones] = useState([]);
  const [selectedMicrophoneId, setSelectedMicrophoneId] = useState("");
  const [isLoadingMicrophones, setIsLoadingMicrophones] = useState(false);
  const [sourceLinks, setSourceLinks] = useState([]);
  const [selectedSourceLinkId, setSelectedSourceLinkId] = useState("");
  const [sourceLinkLabel, setSourceLinkLabel] = useState("");
  const [sourceLinkUrl, setSourceLinkUrl] = useState("");
  const [isSavingSourceLink, setIsSavingSourceLink] = useState(false);
  const [status, setStatus] = useState("MP4 を読み込み、音声を聞いてから録音を始めてください。");
  const [errorText, setErrorText] = useState("");

  useEffect(() => { sourceUrlRef.current = sourceUrl; }, [sourceUrl]);
  useEffect(() => { recordingUrlRef.current = recordingUrl; }, [recordingUrl]);
  useEffect(() => {
    if (!isRecording) return undefined;
    const intervalId = window.setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(intervalId);
  }, [isRecording]);
  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
  }, []);
  useEffect(() => {
    async function loadSourceLinks() {
      if (!window.sourceLinksApi) return;

      try {
        setSourceLinks(await window.sourceLinksApi.list());
      } catch (error) {
        showError("保存済み URL を読み込めませんでした。アプリを再起動して、もう一度お試しください。", error);
      }
    }

    loadSourceLinks();
  }, []);
  useEffect(() => {
    loadMicrophones();
  }, []);
  useEffect(() => {
    setSelectedSourceLinkId((currentId) => sourceLinks.some((link) => link.id === currentId) ? currentId : sourceLinks[0]?.id || "");
  }, [sourceLinks]);

  // Shows an actionable message to the learner while preserving technical details in the console.
  function showError(message, error) {
    console.error(message, error);
    setErrorText(message);
    setStatus("操作を完了できませんでした。");
  }

  async function playMedia(mediaElement, label) {
    if (!mediaElement?.src) {
      setErrorText(`${label}がまだありません。`);
      return;
    }
    try {
      await mediaElement.play();
      setErrorText("");
    } catch (error) {
      showError(`${label}を再生できません。ファイル形式またはブラウザの再生設定を確認してください。`, error);
    }
  }

  function handleSourceChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    setSourceUrl(nextUrl);
    setSourceName(file.name);
    setSourceDuration(0);
    setErrorText("");
    setStatus(`「${file.name}」を読み込みました。右側で再生できます。`);
    event.target.value = "";
  }

  async function handleSubtitleChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const data = parseSubtitles(await file.text(), file.name);
      setSubtitleData(data);
      setSubtitleName(file.name);
      setErrorText("");
      setStatus(`「${file.name}」を読み込みました。`);
    } catch (error) {
      showError("ファイルを読み込めませんでした。.srt、.vtt、または .txt 形式のファイルを選んでください。", error);
    } finally {
      event.target.value = "";
    }
  }

  async function loadMicrophones() {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setErrorText("この環境では入力デバイスを確認できません。");
      return;
    }

    setIsLoadingMicrophones(true);
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((device) => device.kind === "audioinput");
      setMicrophones(inputs);
      setSelectedMicrophoneId((currentId) => inputs.some((device) => device.deviceId === currentId) ? currentId : inputs[0]?.deviceId || "");
      setErrorText("");
    } catch (error) {
      showError("利用可能なマイクを確認できませんでした。Windows のマイク設定を確認してください。", error);
    } finally {
      setIsLoadingMicrophones(false);
    }
  }

  // Requests microphone access and replaces any previous take when the recorder stops.
  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorText("この環境ではマイク録音に対応していません。Chrome または Electron の最新版で開いてください。");
      return;
    }
    try {
      const audioConstraints = selectedMicrophoneId ? { deviceId: { exact: selectedMicrophoneId } } : true;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      await loadMicrophones();
      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      streamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      });
      recorder.addEventListener("stop", () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        mediaRecorderRef.current = null;
        setIsRecording(false);
        if (blob.size === 0) {
          setErrorText("録音データを作成できませんでした。マイク設定を確認して、もう一度お試しください。");
          return;
        }
        if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
        setRecordingUrl(URL.createObjectURL(blob));
        setStatus("録音を保存しました。左側で自分の声を聞けます。");
        setErrorText("");
      });
      recorder.start();
      setRecordingSeconds(0);
      setRecordingDuration(0);
      setIsRecording(true);
      setErrorText("");
      setStatus("録音中です。もう一度ボタンを押すと録音を止めます。");
    } catch (error) {
      showError(getMicrophoneErrorMessage(error), error);
    }
  }

  function handleRecordButtonClick() {
    if (isRecording) {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
        setStatus("録音を処理しています...");
      }
      return;
    }
    startRecording();
  }

  function replaySource() {
    if (sourceVideoRef.current) sourceVideoRef.current.currentTime = 0;
    playMedia(sourceVideoRef.current, "お手本の音声");
  }

  function replayRecording() {
    if (recordingAudioRef.current) recordingAudioRef.current.currentTime = 0;
    playMedia(recordingAudioRef.current, "自分の録音");
  }

  async function saveSourceLink(event) {
    event.preventDefault();
    if (!window.sourceLinksApi) {
      setErrorText("URL 保存はデスクトップアプリで利用できます。Electron アプリから開いてください。");
      return;
    }

    setIsSavingSourceLink(true);
    try {
      const links = await window.sourceLinksApi.add({ label: sourceLinkLabel, url: sourceLinkUrl });
      setSourceLinks(links);
      setSelectedSourceLinkId(links[0]?.id || "");
      setSourceLinkLabel("");
      setSourceLinkUrl("");
      setStatus("お手本サイトを保存しました。保存済みリストからすぐに開けます。");
      setErrorText("");
    } catch (error) {
      showError("URL を保存できません。http:// または https:// から始まる URL を入力してください。", error);
    } finally {
      setIsSavingSourceLink(false);
    }
  }

  async function openSourceLink(sourceLink) {
    try {
      await window.sourceLinksApi?.open(sourceLink);
    } catch (error) {
      showError("お手本サイトを開けませんでした。URL を確認してください。", error);
    }
  }

  async function removeSourceLink(id) {
    try {
      const links = await window.sourceLinksApi?.remove(id);
      setSourceLinks(links || []);
    } catch (error) {
      showError("保存済み URL を削除できませんでした。", error);
    }
  }

  const selectedSourceLink = sourceLinks.find((sourceLink) => sourceLink.id === selectedSourceLinkId);
  const activeSubtitle = subtitleData?.type === "timed" ? subtitleData.cues.find((cue) => sourceCurrentTime >= cue.start && sourceCurrentTime < cue.end) : null;

  return <main className="shadowing-app">
    <header className="app-header"><div><p className="eyebrow">SHADOWING PRACTICE</p><h1>聞く。話す。すぐ聞き直す。</h1></div><p className="header-note">すべてこの端末内で再生・録音します</p></header>
    <section className="practice-flow" aria-label="練習の流れ"><span>1. お手本を聞く</span><span>2. 録音する</span><span>3. 自分の声を聞く</span><span>4. もう一度録音する</span></section>
    <div className="status-message" role="status"><span className={isRecording ? "status-dot is-live" : "status-dot"} aria-hidden="true" /><span>{status}</span></div>
    {errorText && <div className="error-message" role="alert">{errorText}</div>}
    <section className="practice-grid">
      <article className="practice-panel recording-panel">
        <div className="panel-heading"><div><p className="panel-label">YOUR VOICE</p><h2>自分の録音</h2></div><span className={isRecording ? "recording-state is-recording" : "recording-state"}>{isRecording ? `REC ${formatDuration(recordingSeconds)}` : "READY"}</span></div>
        <div className="recorder-display" aria-live="polite"><div className="recording-ring" aria-hidden="true"><span /></div><strong>{isRecording ? "録音中" : recordingUrl ? "最新テイク" : "録音の準備完了"}</strong><span>{isRecording ? formatDuration(recordingSeconds) : recordingUrl ? `${formatDuration(recordingDuration)} の録音` : "マイクを使って話してみましょう"}</span></div>
        <div className="microphone-picker"><div className="microphone-picker__head"><label htmlFor="microphone">入力デバイス</label><button type="button" onClick={loadMicrophones} disabled={isRecording || isLoadingMicrophones}>{isLoadingMicrophones ? "確認中" : "再読込"}</button></div><select id="microphone" value={selectedMicrophoneId} onChange={(event) => setSelectedMicrophoneId(event.target.value)} disabled={isRecording || microphones.length === 0}><option value="">既定のマイク</option>{microphones.map((microphone, index) => <option key={microphone.deviceId} value={microphone.deviceId}>{microphone.label || `マイク ${index + 1}`}</option>)}</select></div>
        <button className={isRecording ? "record-button is-active" : "record-button"} type="button" onClick={handleRecordButtonClick}><span className="record-icon" aria-hidden="true" />{isRecording ? "録音を止める" : recordingUrl ? "新しく録音する" : "録音を始める"}</button>
        <audio ref={recordingAudioRef} className="audio-player" controls src={recordingUrl || undefined} onLoadedMetadata={(event) => setRecordingDuration(event.currentTarget.duration)} onError={(event) => showError("録音を読み込めませんでした。もう一度録音してください。", event)} />
        <button className="outline-button" type="button" onClick={replayRecording} disabled={!recordingUrl || isRecording}>最初から聞く</button>
      </article>
      <article className="practice-panel source-panel">
        <div className="panel-heading"><div><p className="panel-label">MODEL AUDIO</p><h2>お手本の MP4</h2></div>{sourceDuration > 0 && <span className="duration">{formatDuration(sourceDuration)}</span>}</div>
        <label className="file-drop"><input type="file" accept="video/mp4,video/*,audio/*" onChange={handleSourceChange} /><span className="file-icon" aria-hidden="true">+</span><strong>{sourceName || "MP4 を選ぶ"}</strong><small>{sourceName ? "別のファイルを選ぶ" : "動画または音声ファイル"}</small></label>
        <section className="source-links" aria-label="お手本サイト">
          <div className="source-links__head"><strong>お手本サイト</strong><span>URL を JSON に保存</span></div>
          <form className="source-links__form" onSubmit={saveSourceLink}>
            <input value={sourceLinkLabel} onChange={(event) => setSourceLinkLabel(event.target.value)} placeholder="表示名（任意）" aria-label="お手本サイトの表示名" />
            <input value={sourceLinkUrl} onChange={(event) => setSourceLinkUrl(event.target.value)} placeholder="https://example.com" type="url" required aria-label="お手本サイトの URL" />
            <button type="submit" disabled={isSavingSourceLink}>{isSavingSourceLink ? "保存中" : "保存"}</button>
          </form>
          {sourceLinks.length > 0 && <div className="source-links__picker">
            <select value={selectedSourceLinkId} onChange={(event) => setSelectedSourceLinkId(event.target.value)} aria-label="保存済みのお手本サイト">
              {sourceLinks.map((sourceLink) => <option key={sourceLink.id} value={sourceLink.id}>{sourceLink.label}</option>)}
            </select>
            <button className="source-link-open" type="button" onClick={() => openSourceLink(selectedSourceLink)} disabled={!selectedSourceLink}>開く</button>
            <button className="source-link-delete" type="button" onClick={() => removeSourceLink(selectedSourceLink.id)} disabled={!selectedSourceLink}>削除</button>
          </div>}
        </section>
        <label className="subtitle-file"><input type="file" accept=".srt,.vtt,.txt,text/vtt,application/x-subrip,text/plain" onChange={handleSubtitleChange} /><span>字幕 / テキスト</span><strong>{subtitleName || "SRT / VTT / TXT"}</strong></label>
        <div className="source-player">
          <video ref={sourceVideoRef} className={sourceUrl ? "source-video" : "source-video is-empty"} controls={Boolean(sourceUrl)} src={sourceUrl || undefined} onLoadedMetadata={(event) => setSourceDuration(event.currentTarget.duration)} onTimeUpdate={(event) => setSourceCurrentTime(event.currentTarget.currentTime)} onSeeked={(event) => setSourceCurrentTime(event.currentTarget.currentTime)} onError={(event) => showError("このファイルを再生できません。MP4 など対応形式のファイルを選んでください。", event)}>この環境では動画を再生できません。</video>
          {subtitleData && subtitleData.type === "timed" && <div className="subtitle-display" aria-live="polite">{activeSubtitle?.text || ""}</div>}
          {subtitleData && subtitleData.type === "text" && <div className="text-display" aria-live="polite">{subtitleData.content}</div>}
        </div>
        <button className="outline-button" type="button" onClick={replaySource} disabled={!sourceUrl}>最初から聞く</button>
      </article>
    </section>
  </main>;
}
