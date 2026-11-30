// One-time microphone grant for the extension (side panels can't show the prompt).
document.getElementById('allow').onclick = async () => {
  const msg = document.getElementById('msg');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    msg.textContent = 'Microphone allowed. You can close this tab and press 🎤 in Understudy.';
  } catch (e) { msg.textContent = 'Not allowed: ' + e.message; }
};
