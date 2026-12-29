(() => {
  const root = document.querySelector('#hengduan-atlas');
  const map = root.querySelector('#ha-map-view');
  const scene = root.querySelector('#ha-scene');
  const panel = root.querySelector('#ha-reading-panel');
  const facts = root.querySelector('#ha-place-facts');
  const mapButton = root.querySelector('.mobile-map-switch [data-mobile-view="map"]');
  const compact = matchMedia('(max-width:760px), (pointer:coarse) and (max-height:530px)');

  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'sheet-handle';
  handle.hidden = true;
  panel.prepend(handle);

  function isPlaceReading() {
    if (!compact.matches || map.hidden || root.dataset.view !== 'places' || map.dataset.mobileView !== 'reading') return false;
    const snapshot = history.state?.atlas;
    const background = snapshot?.route === location.hash && snapshot.background;
    const route = new URLSearchParams((background || location.hash).slice(1));
    return route.has('place') || (route.has('group') && route.has('member'));
  }

  function sync() {
    if (root.dataset.journal === 'open') {
      handle.hidden = true;
      return;
    }
    if (!isPlaceReading()) {
      if (root.dataset.sheet) delete root.dataset.sheet;
      handle.hidden = true;
      return;
    }
    if (root.dataset.sheet !== 'full' && root.dataset.sheet !== 'half') root.dataset.sheet = 'half';
    const full = root.dataset.sheet === 'full';
    // A two-photo group keeps its actions on a separate line under the
    // compact title. Other complex headers keep their full layout.
    const lead = facts.firstElementChild;
    panel.classList.toggle('paired-heading',
      Boolean(lead?.matches('.landmark-photo,.reader-photos')) &&
      panel.querySelector('#ha-title').textContent.length <= 10 &&
      (lead.matches('.photo-pair') ||
       !panel.querySelector('.context-navigation button:not([hidden],[data-place-return],[data-nav-overview],.group-reading-return)')));
    if (scene.inert !== full) scene.inert = full;
    handle.hidden = false;
    handle.setAttribute('aria-expanded', String(full));
    const label = full ? '收回半屏' : '展开全文';
    if (handle.textContent !== label) handle.textContent = label;
  }

  function resize(size,byButton=false) {
    if (!isPlaceReading() || root.dataset.journal === 'open' || size === root.dataset.sheet) return;
    root.dataset.sheet = size;
    sync();
    uiMotion.sheet(panel,size==='full');
    root.dispatchEvent(new CustomEvent('atlas-sheet-change', {bubbles:true,detail:{byButton}}));
  }

  let gesture;
  let consumed = false;
  handle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    consumed = false;
    gesture = {id:event.pointerId, y:event.clientY};
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointercancel', () => { gesture = null; });
  handle.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const delta = event.clientY - gesture.y;
    gesture = null;
    if (Math.abs(delta) < 32) return;
    consumed = true;
    if (delta < 0) resize('full');
    else if (root.dataset.sheet === 'full') resize('half');
    else {
      setMobileView('map');
      scheduleNavigationSnapshot();
      mapButton.focus({preventScroll:true});
    }
  });
  handle.addEventListener('click', event => {
    if (consumed && event.detail !== 0) {
      consumed = false;
      return;
    }
    resize(root.dataset.sheet === 'half' ? 'full' : 'half',true);
  });

  const observer = new MutationObserver(sync);
  observer.observe(root, {attributes:true, attributeFilter:['data-view','data-sheet','data-journal']});
  observer.observe(map, {attributes:true, attributeFilter:['hidden','data-mobile-view']});
  observer.observe(scene, {attributes:true, attributeFilter:['inert']});
  observer.observe(facts, {childList:true, attributes:true, attributeFilter:['hidden']});
  compact.addEventListener('change', sync);
  window.addEventListener('popstate', sync);
  sync();
})();
