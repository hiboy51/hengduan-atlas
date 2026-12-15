(() => {
  addEventListener('error', event => {
    if (!(event.target instanceof HTMLScriptElement) || !event.target.defer ||
        !/\/tiles\/atlas-[0-9a-f]{12}\.js$/.test(new URL(event.target.src).pathname)) return;
    const status = document.querySelector('.atlas-loading-status');
    if (status) status.textContent = '互动地图未能加载，请刷新页面重试。';
  }, true);
  const closeupLinks = ATLAS_CLOSEUP_LINKS;
  const groupLinks = ATLAS_GROUP_LINKS;
  const route = new URLSearchParams(location.hash.slice(1));
  const place = route.get('place');
  const group = route.get('group');
  if (route.has('topic')) return;
  const layers = ATLAS_LAYER_URLS;
  const index = Object.hasOwn(groupLinks,group) ? groupLinks[group] :
    (Object.hasOwn(closeupLinks,place) ? closeupLinks[place] : null);
  if (index === null) return;
  const bundle = layers[index];
  // Share the in-flight response with the atlas, including when HTTP caching is disabled.
  const response = fetch(bundle).then(result => result.ok ? result.json() : null).catch(() => null);
  window.atlasInitialLayer = { bundle, response };
})();
