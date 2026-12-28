// 3D-terreinkaart met eigen tegels. window.MAP = {init, day, all, fly, focus}
window.MAP = (() => {
  let map, ok = false, want = -1, days = [], pins = [], dot, raf = 0, active = -1, onPin;
  const has = new Set(window.TILES), mem = new Map();
  const small = matchMedia('(max-width:860px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const pad = () => small.matches ? {top:50,bottom:70,left:30,right:30} : {top:90,bottom:110,left:70,right:70};
  const line = (c) => ({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:c}});
  const fc = (f) => ({type:'FeatureCollection',features:f});
  const box = (cs) => cs.reduce((b,[x,y]) => [[Math.min(b[0][0],x),Math.min(b[0][1],y)],[Math.max(b[1][0],x),Math.max(b[1][1],y)]], [[99,99],[-99,-99]]);
  const place = (id) => PLACES.find((p) => p.id === id);

  // De kaart is zwaar: pas starten als hij bijna in beeld komt, of als de pagina klaar is en er even niet gescrold wordt.
  function init(cb) {
    onPin = cb;
    let begun = false, rust = 0;
    const el = document.getElementById('map');
    const begin = () => {
      if (begun) return; begun = true; near.disconnect(); clearTimeout(rust); removeEventListener('scroll', wacht);
      const s = document.createElement('script'); s.src = document.getElementById('mapjs').href; s.onload = start;
      s.onerror = () => { document.getElementById('mapMsg').textContent = 'De kaart kon niet laden. Ververs de pagina.'; };
      document.head.append(s);
    };
    const wacht = () => { clearTimeout(rust); rust = setTimeout(begin, 1200); };
    const near = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) begin(); }, {rootMargin:'150% 0px'});
    near.observe(el);
    const klaar = () => { if (!begun) { addEventListener('scroll', wacht, {passive:true}); wacht(); } };
    document.readyState === 'complete' ? klaar() : addEventListener('load', klaar, {once:true});
  }
  function start() {
    // De ingebouwde controle of een pin achter een berg zit leest elk beeld de videokaart uit en maakt de kaart schokkerig.
    maplibregl.Marker.prototype._updateOpacity = function () {};
    const msg = document.getElementById('mapMsg');
    try {
      maplibregl.addProtocol('geo', async (p, ctl) => {
        const name = p.url.slice(6);
        if (!has.has(name)) throw new Error('geen tegel');
        if (!mem.has(name)) { const r = await fetch('map/' + name, {signal: ctl.signal}); if (!r.ok) throw new Error(r.status); mem.set(name, await r.blob()); }
        return {data: await mem.get(name).arrayBuffer()};
      });
      const bounds = [40.78, 40.98, 46.4, 43.58];
      const ring = BORDER.geometry.type === 'Polygon' ? [BORDER.geometry.coordinates[0]] : BORDER.geometry.coordinates.map((p) => p[0]);
      const mask = {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[[30,35],[56,35],[56,49],[30,49],[30,35]],...ring]}};
      map = new maplibregl.Map({
        container:'map', center:[44.2,42.1], zoom:6.6, pitch:45, bearing:-12, maxTileCacheSize:400, minZoom:5.8, maxZoom:12.5, maxPitch:72,
        maxBounds:[[38.5,39.4],[49,45]], attributionControl:false, pixelRatio:Math.min(devicePixelRatio, 1.25), fadeDuration:0,
        locale:{"NavigationControl.ZoomIn":"Inzoomen","NavigationControl.ZoomOut":"Uitzoomen","NavigationControl.ResetBearing":"Draai naar het noorden"},
        style:{version:8,
          sources:{
            sat:{type:'raster',tiles:['geo://sat/{z}-{x}-{y}.jpg'],tileSize:512,minzoom:6,maxzoom:9,bounds},
            sat10:{type:'raster',tiles:['geo://sat/{z}-{x}-{y}.jpg'],tileSize:512,minzoom:10,maxzoom:10,bounds},
            dem:{type:'raster-dem',tiles:['geo://dem/{z}-{x}-{y}.png'],tileSize:256,encoding:'terrarium',minzoom:6,maxzoom:9,bounds},
            mask:{type:'geojson',data:mask}, border:{type:'geojson',data:BORDER},
            routes:{type:'geojson',data:fc([])}, now:{type:'geojson',data:fc([])}
          },
          layers:[
            {id:'bg',type:'background',paint:{'background-color':'#000'}},
            {id:'sat',type:'raster',source:'sat',paint:{'raster-saturation':.08,'raster-contrast':.1,'raster-brightness-min':.05,'raster-fade-duration':0}},
            {id:'sat10',type:'raster',source:'sat10',minzoom:9.6,paint:{'raster-saturation':.08,'raster-contrast':.1,'raster-brightness-min':.05,'raster-fade-duration':0}},
            {id:'mask',type:'fill',source:'mask',paint:{'fill-color':'#000','fill-opacity':1}},
            {id:'border',type:'line',source:'border',paint:{'line-color':'#fff','line-opacity':.65,'line-width':1.2}},
            {id:'routes',type:'line',source:'routes',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':2.5,'line-opacity':.85}},
            {id:'now0',type:'line',source:'now',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':8}},
            {id:'now',type:'line',source:'now',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#e0231c','line-width':5}}
          ]}
      });
    } catch (e) { msg.textContent = 'Deze browser kan de 3D-kaart niet tonen. De route staat hiernaast.'; return; }
    map.addControl(new maplibregl.NavigationControl({visualizePitch:true}), 'top-right');
    map.addControl(new maplibregl.AttributionControl({compact:true,customAttribution:'Sentinel-2 cloudless 2016 door EOX (CC BY 4.0) · © OpenStreetMap · Tilezen/Mapzen · geoBoundaries'}), 'top-left');
    map.on('error', (e) => { if (!/geen tegel|abort/i.test(e.error && e.error.message)) console.warn(e.error); });
    map.on('style.load', () => {
      map.setTerrain({source:'dem',exaggeration:1.5});
      try { map.setSky({'sky-color':'#000','horizon-color':'#000','fog-color':'#000','sky-horizon-blend':0,'horizon-fog-blend':0,'fog-ground-blend':1}); } catch (e) { /* oudere versie */ }
      ok = true; msg.hidden = true; draw(); want >= 0 ? day(want) : all();
      const at = document.querySelector('.maplibregl-ctrl-attrib'); if (at) at.classList.remove('maplibregl-compact-show');
    });
    ['mousedown','touchstart','wheel'].forEach((t) => map.getCanvasContainer().addEventListener(t, stop, {passive:true}));
  }
  function set(list) { days = list; want = -1; if (ok) { draw(); all(); } }
  function draw() {
    map.getSource('routes').setData(fc(days.filter((d) => ROUTES[d.r]).map((d) => line(ROUTES[d.r].coords))));
    map.getSource('now').setData(fc([]));
    pins.forEach((p) => p.m.remove()); pins = [];
    const seen = new Set();
    const pin = (id, i, stay) => {
      const s = stay && window.stayOf(id), p = s && s.lat ? s : place(stay ? (id === 'airport' ? 'airporthotel' : id === 'vardzia' ? 'tmogvi' : id === 'gudauri' ? 'gudauritown' : id.replace(/b$/, '')) : id);
      const key = id + !!stay;
      if (!p || seen.has(key)) return; seen.add(key);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (stay ? ' stay' : '');
      const name = stay ? 'Accommodatie: ' + T.bedName[id] : T.names[id];
      b.setAttribute('aria-label', name);
      b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = name;
      if (stay) b.firstChild.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 5v14M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-8v6"/><circle cx="6.500" cy="11" r="1.800"/></svg>';
      else { const ph = PH(id)[0]; if (ph) b.firstChild.style.backgroundImage = `url("${thumb(ph.file)}")`; }
      b.onclick = (e) => { e.stopPropagation(); stop(); onPin(id, i, stay); };
      pins.push({id, i, stay, el:b, m:new maplibregl.Marker({subpixelPositioning:true,element:b,anchor:'bottom',offset:stay ? [22,0] : [0,0]}).setLngLat([p.lng,p.lat]).addTo(map)});
    };
    if (days.length) pin('tbilisi1', 0, true);
    days.forEach((d, i) => { d.stops.forEach((s) => pin(s, i)); pin(d.bed, i, true); });
  }
  function redraw() { if (!ok) return; const a = active; draw(); mark(a); if (a >= 0 && days[a]) map.getSource('now').setData(line(ROUTES[days[a].r].coords)); }
  function mark(i) { active = i; pins.forEach((p) => p.el.classList.toggle('off', i >= 0 && p.i !== i)); }
  function go(cs, o) {
    const cam = map.cameraForBounds(box(cs), {padding:pad(), bearing:o.bearing || 0, pitch:o.pitch || 0});
    if (cam) map.easeTo({...cam, zoom:Math.min(cam.zoom - (o.back || 0), 11.6), pitch:o.pitch, bearing:o.bearing, duration:calm.matches ? 0 : 1600});
  }
  function all() {
    if (!ok) { want = -1; return; } stop(); mark(-1); map.getSource('now').setData(fc([]));
    const cs = days.flatMap((d) => ROUTES[d.r] ? ROUTES[d.r].coords : []);
    if (cs.length) go(cs, {pitch:48, bearing:-8, back:.15});
  }
  function day(i) {
    if (!ok) want = i;
    if (!ok || !days[i] || !ROUTES[days[i].r]) return; stop(); mark(i);
    const cs = ROUTES[days[i].r].coords; map.getSource('now').setData(line(cs));
    go(cs, {pitch:58, bearing:[-20,-14,20,-35,-12,25,12,20][i] || 0, back:.35});
  }
  function focus(id, stay) {
    if (!ok) return; const p = pins.find((q) => q.id === id && !!q.stay === !!stay); if (!p) return;
    stop(); map.easeTo({center:p.m.getLngLat(), zoom:11.4, pitch:64, bearing:map.getBearing() + 25, duration:calm.matches ? 0 : 1800, offset:small.matches ? [0,-60] : [120,40]});
  }
  const dist = (a, b) => Math.hypot((a[0]-b[0]) * 82.6, (a[1]-b[1]) * 111.2);
  function fly(i, done) {
    if (!ok || !ROUTES[days[i].r]) return; day(i);
    const cs = ROUTES[days[i].r].coords, cum = [0];
    for (let k = 1; k < cs.length; k++) cum.push(cum[k-1] + dist(cs[k-1], cs[k]));
    const L = cum[cum.length-1], ms = Math.min(26000, Math.max(9000, L * 130));
    const at = (d) => { d = Math.min(L, Math.max(0, d)); let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; cum[m] <= d ? lo = m : hi = m; } const f = (d - cum[lo]) / (cum[hi] - cum[lo] || 1); return [cs[lo][0] + (cs[hi][0] - cs[lo][0]) * f, cs[lo][1] + (cs[hi][1] - cs[lo][1]) * f]; };
    if (calm.matches) return done && done();
    const e = document.createElement('div'); e.className = 'car-dot';
    dot = new maplibregl.Marker({subpixelPositioning:true,element:e}).setLngLat(cs[0]).addTo(map);
    const head = (d) => { const a = at(d), b = at(d + 14); return Math.atan2((b[0]-a[0]) * 82.6, (b[1]-a[1]) * 111.2) * 180 / Math.PI; };
    let bear = head(0), t0, cx = cs[0][0], cy = cs[0][1], last = 0, elev = null;
    map.stop(); map.flyTo({center:cs[0], zoom:10.6, pitch:66, bearing:bear, duration:2200});
    fly.done = done;
    raf = requestAnimationFrame(function step(now) {
      t0 = t0 || now + 2250; const p = (now - t0) / ms;
      if (p >= 0) {
        const d = Math.min(1, p) * L, want = d > L - 14 ? bear : head(d);
        const dt = Math.min(100, now - (last || now - 16)); last = now;
        const k = 1 - Math.exp(-dt / 900), q = 1 - Math.exp(-dt / 350);
        bear += ((want - bear + 540) % 360 - 180) * k;
        const c = at(d); cx += (c[0] - cx) * q; cy += (c[1] - cy) * q; dot.setLngLat(c);
        const h = map.terrain ? map.terrain.getElevationForLngLatZoom(new maplibregl.LngLat(cx, cy), map.transform.tileZoom) : 0;
        elev = elev === null ? map.transform.elevation : elev + (h - elev) * (1 - Math.exp(-dt / 1200));
        map._elevationFreeze = true; map.transform.elevation = elev;
        map.jumpTo({center:[cx, cy], bearing:bear, zoom:10.6, pitch:66});
        if (p >= 1) { stop(); return; }
      }
      raf = requestAnimationFrame(step);
    });
  }
  function stop() { cancelAnimationFrame(raf); if (raf && map) map._elevationFreeze = false; raf = 0; if (dot) { dot.remove(); dot = null; } const f = fly.done; fly.done = null; f && f(); }
  return {init, set, redraw, day, all, fly, focus, stop, get active() { return active; }, get flying() { return !!raf; }, get map() { return map; }};
})();
