(async () => {
  if (
    location.origin === "https://aditya9vyas.github.io" ||
    document.querySelector("input[type=password]")
  )
    return false;
  const url = location.origin + location.pathname;
  const key = "item:" + crypto.randomUUID();
  await chrome.storage.local.set({
    [key]: {
      url,
      title: document.title || url,
      body: document.body.innerText.slice(0, 50000),
      time: Date.now(),
    },
  });
  return key;
})();
