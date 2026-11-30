// Opens the side panel from the toolbar icon or Alt+U.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
chrome.commands.onCommand.addListener((cmd, tab) => {
  if (cmd === 'open-understudy' && tab) chrome.sidePanel.open({ windowId: tab.windowId });
});
