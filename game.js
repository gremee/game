(() => {
  const SUPABASE_URL = 'https://tcosdktfqilddbaikxtx.supabase.co';
  const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRjb3Nka3RmcWlsZGRiYWlreHR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4MDQwMzAsImV4cCI6MjExMjM4MDAzMH0.iEGTr8sN23wlN3tV2FulUohpUAprKHwayuoVNbJlBew';

  const $ = s => document.querySelector(s);
  const R = n => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/[<>&"]/g, '');

  // ==================== ЗВУК (Web Audio API) ====================
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null, muted = false;
  function tone(freq, dur = 0.15, vol = 0.2, type = 'sine', slide = 0) {
    if (muted || !AC) return;
    try {
      ac = ac || new AC();
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, ac.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, ac.currentTime + dur);
      g.gain.setValueAtTime(vol, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      o.connect(g);
      g.connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + dur);
    } catch (e) {}
  }
  const sfxBonk = () => { tone(260, 0.18, 0.45, 'triangle', 75); setTimeout(() => tone(140, 0.22, 0.4, 'sawtooth', 55), 70); };
  const sfxSiren = () => { tone(520, 0.35, 0.22, 'sawtooth', 780); setTimeout(() => tone(780, 0.35, 0.22, 'sawtooth', 520), 350); };
  const sfxMop = () => tone(420, 0.12, 0.15, 'sine', 680);
  const sfxHide = () => tone(190, 0.25, 0.3, 'square', 110);
  const sfxFound = () => { tone(130, 0.5, 0.45, 'sawtooth', 95); setTimeout(() => tone(98, 0.7, 0.5, 'sawtooth', 72), 260); };

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 3200);
  }

  // ==================== КАРТА ДОМА (18 x 16 тайлов, 1 тайл = 2.0м) ====================
  // 0: пол коридора/гостиной, 1: стена дома, 2: плитка кухни, 3: плитка ванной, 4: улица/двор
  const TILE = 2.0;
  const MAP_W = 18, MAP_H = 16;
  const MAP = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,2,2,2,2,2,1,0,0,0,0,1,3,3,3,3,3,1],
    [1,2,2,2,2,2,1,0,0,0,0,1,3,3,3,3,3,1],
    [1,2,2,2,2,2,0,0,0,0,0,0,3,3,3,3,3,1],
    [1,2,2,2,2,2,1,0,0,0,0,1,3,3,3,3,3,1],
    [1,1,1,0,1,1,1,0,0,0,0,1,1,1,0,1,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,0,1,1,1,0,0,0,0,1,1,1,0,1,1,1],
    [1,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,0,0,1,1,1,1,1,1,1,1],
    [4,4,4,4,4,4,4,4,0,0,4,4,4,4,4,4,4,4],
    [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4]
  ];

  // Тайники (6 штук по разным комнатам)
  const SPOTS_DEF = [
    { id: 0, name: 'Огромный холодильник (Кухня)', gx: 1.7, gz: 1.7, w: 1.3, h: 2.3, d: 1.2, col: 0xdbe7f0 },
    { id: 1, name: 'Старый шифоньер (Гостиная)', gx: 1.7, gz: 11.1, w: 1.6, h: 2.4, d: 1.0, col: 0x5c3822 },
    { id: 2, name: 'Чугунная ванна (Ванная)', gx: 16.0, gz: 1.8, w: 1.8, h: 0.9, d: 1.1, col: 0xeef6fa },
    { id: 3, name: 'Двуспальная кровать (Спальня)', gx: 15.8, gz: 10.8, w: 2.0, h: 0.85, d: 1.8, col: 0x7c2d36 },
    { id: 4, name: 'Комод с барахлом (Спальня)', gx: 12.6, gz: 9.6, w: 1.3, h: 1.3, d: 0.9, col: 0x70482c },
    { id: 5, name: 'Тумба под ТВ (Гостиная)', gx: 5.2, gz: 9.6, w: 1.4, h: 1.0, d: 0.9, col: 0x40291a }
  ];

  // ==================== THREE.JS СЦЕНА И ТЕКСТУРЫ ====================
  const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070911);
  scene.fog = new THREE.FogExp2(0x070911, 0.032);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 80);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function makeTex(drawFn, size = 256, repeat = 1) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    drawFn(cv.getContext('2d'), size);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    return t;
  }

  const texWood = makeTex((ctx, s) => {
    ctx.fillStyle = '#5a3b24';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#472d1a';
    for (let y = 0; y < s; y += 32) ctx.fillRect(0, y, s, 3);
    for (let x = 0; x < s; x += 64) ctx.fillRect(x, 0, 2, s);
  }, 256, 12);

  const texCheck = makeTex((ctx, s) => {
    const q = s / 4;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#232834' : '#cfd6e2';
        ctx.fillRect(x * q, y * q, q, q);
      }
    }
  }, 256, 10);

  const texWall = makeTex((ctx, s) => {
    ctx.fillStyle = '#3d4557';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x < s; x += 24) ctx.fillRect(x, 0, 8, s);
  }, 256, 2);

  const texAsphalt = makeTex((ctx, s) => {
    ctx.fillStyle = '#1b1f27';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.2)';
      ctx.fillRect(R(s), R(s), 3, 3);
    }
  }, 256, 8);

  // Свет
  const hemiLight = new THREE.HemisphereLight(0x8fa8d6, 0x261c14, 0.38);
  scene.add(hemiLight);

  const roomLights = [];
  [[3.5, 2.5], [14.5, 2.5], [9, 6.5], [3.5, 10.5], [14.5, 10.5]].forEach(([gx, gz]) => {
    const pl = new THREE.PointLight(0xffdfa8, 0.65, 13);
    pl.position.set(gx * TILE, 3.0, gz * TILE);
    scene.add(pl);
    roomLights.push(pl);
  });

  // Фонарик / УФ-сканер игрока
  const flashLight = new THREE.SpotLight(0xfff4d6, 2.2, 22, Math.PI / 5.2, 0.45, 1.1);
  flashLight.castShadow = true;
  const flashTarget = new THREE.Object3D();
  scene.add(flashLight);
  scene.add(flashTarget);
  flashLight.target = flashTarget;

  // Строим дом
  const wallBoxes = [];
  const wallGeo = new THREE.BoxGeometry(TILE, 3.4, TILE);
  const wallMat = new THREE.MeshStandardMaterial({ map: texWall, roughness: 0.85 });

  // Полы
  const floorMain = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W * TILE, 13 * TILE), new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.8 }));
  floorMain.rotation.x = -Math.PI / 2;
  floorMain.position.set((MAP_W * TILE) / 2, 0, 6.5 * TILE);
  floorMain.receiveShadow = true;
  scene.add(floorMain);

  const floorKitchen = new THREE.Mesh(new THREE.PlaneGeometry(6 * TILE, 5 * TILE), new THREE.MeshStandardMaterial({ map: texCheck, roughness: 0.6 }));
  floorKitchen.rotation.x = -Math.PI / 2;
  floorKitchen.position.set(3.5 * TILE, 0.01, 3 * TILE);
  floorKitchen.receiveShadow = true;
  scene.add(floorKitchen);

  const floorStreet = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W * TILE, 4 * TILE), new THREE.MeshStandardMaterial({ map: texAsphalt, roughness: 0.9 }));
  floorStreet.rotation.x = -Math.PI / 2;
  floorStreet.position.set((MAP_W * TILE) / 2, 0, 14.5 * TILE);
  scene.add(floorStreet);

  // Потолок дома
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W * TILE, 13 * TILE), new THREE.MeshStandardMaterial({ color: 0x1e222d, side: THREE.DoubleSide }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set((MAP_W * TILE) / 2, 3.4, 6.5 * TILE);
  scene.add(ceiling);

  for (let z = 0; z < MAP_H; z++) {
    for (let x = 0; x < MAP_W; x++) {
      if (MAP[z][x] === 1) {
        const m = new THREE.Mesh(wallGeo, wallMat);
        m.position.set((x + 0.5) * TILE, 1.7, (z + 0.5) * TILE);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        wallBoxes.push({ minX: x * TILE, maxX: (x + 1) * TILE, minZ: z * TILE, maxZ: (z + 1) * TILE });
      }
    }
  }

  // Входная дверь (закрыта для следователя в Фазе 1)
  const frontDoor = new THREE.Mesh(
    new THREE.BoxGeometry(2 * TILE, 2.8, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x8b2635, roughness: 0.6 })
  );
  frontDoor.position.set(9 * TILE, 1.4, 12.5 * TILE);
  scene.add(frontDoor);

  // Полицейская машина на улице
  const copCar = new THREE.Group();
  const carBody = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 1.9), new THREE.MeshStandardMaterial({ color: 0x172033, roughness: 0.4 }));
  carBody.position.y = 0.7;
  const carRoof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 1.7), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
  carRoof.position.set(-0.2, 1.55, 0);
  const sirenRed = new THREE.PointLight(0xff1e2d, 2.5, 14);
  sirenRed.position.set(-0.2, 2.2, -0.4);
  const sirenBlue = new THREE.PointLight(0x1e6fff, 2.5, 14);
  sirenBlue.position.set(-0.2, 2.2, 0.4);
  copCar.add(carBody, carRoof, sirenRed, sirenBlue);
  copCar.position.set(5.5 * TILE, 0, 14.3 * TILE);
  scene.add(copCar);

  // Стол с пиццей на кухне (декор)
  const kTable = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.2), new THREE.MeshStandardMaterial({ color: 0x6b442a }));
  kTable.position.set(4.2 * TILE, 0.425, 2.6 * TILE);
  scene.add(kTable);
  wallBoxes.push({ minX: 4.2 * TILE - 1.0, maxX: 4.2 * TILE + 1.0, minZ: 2.6 * TILE - 0.6, maxZ: 2.6 * TILE + 0.6 });

  const pizza = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
  pizza.position.set(4.2 * TILE, 0.88, 2.6 * TILE);
  scene.add(pizza);

  // Тайники (мебель)
  const spotMeshes = [];
  SPOTS_DEF.forEach(sp => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(sp.w, sp.h, sp.d),
      new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.65 })
    );
    mesh.position.set(sp.gx * TILE, sp.h / 2, sp.gz * TILE);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    spotMeshes.push(mesh);
    wallBoxes.push({
      minX: sp.gx * TILE - sp.w / 2,
      maxX: sp.gx * TILE + sp.w / 2,
      minZ: sp.gz * TILE - sp.d / 2,
      maxZ: sp.gz * TILE + sp.d / 2
    });
  });

  // Пятна улик / следов на полу
  const puddleGroup = new THREE.Group();
  scene.add(puddleGroup);
  const puddleMeshes = new Map();

  function syncPuddles(puddles) {
    const seen = new Set();
    for (const p of puddles) {
      seen.add(p.id);
      let m = puddleMeshes.get(p.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.CircleGeometry(p.uvOnly ? 0.24 : 0.48, 14),
          new THREE.MeshBasicMaterial({ color: p.uvOnly ? 0xa855f7 : 0xb91c1c, transparent: true, opacity: 0.85 })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(p.x, p.uvOnly ? 0.025 : 0.02, p.z);
        puddleGroup.add(m);
        puddleMeshes.set(p.id, m);
      }
      // УФ-следы видны только при включённом УФ-сканере следователя
      m.visible = !p.uvOnly || (myChar() && myChar().role === 'detective' && currentTool === 1);
    }
    for (const [id, m] of puddleMeshes) {
      if (!seen.has(id)) {
        puddleGroup.remove(m);
        puddleMeshes.delete(id);
      }
    }
  }

  // ==================== 3D МОДЕЛИ ПЕРСОНАЖЕЙ ====================
  const OUTFITS = [
    { name: 'Красный свитер', col: 0xdc2626, hat: 0 },
    { name: 'Синий халат', col: 0x2563eb, hat: 1 },
    { name: 'Жёлтая куртка', col: 0xeab308, hat: 2 },
    { name: 'Зелёный пиджак', col: 0x16a34a, hat: 3 },
    { name: 'Фиолетовый костюм', col: 0x9333ea, hat: 4 }
  ];
  const BOT_NAMES = ['Дядя Боря', 'Бабка Зина', 'Олег ИТ', 'Сосед Толик', 'Гоша Курьер'];

  const charMeshes = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const out = OUTFITS[i];

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 1.15, 14),
      new THREE.MeshStandardMaterial({ color: out.col, roughness: 0.6 })
    );
    body.position.y = 0.62;
    body.castShadow = true;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.5 })
    );
    head.position.y = 1.42;
    head.castShadow = true;

    // Глаза
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
    eyeL.position.set(-0.09, 1.46, 0.25);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
    eyeR.position.set(0.09, 1.46, 0.25);

    // Смешная шляпа
    let hat;
    if (out.hat === 0) {
      hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.35, 12), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      hat.position.y = 1.78;
    } else if (out.hat === 1) {
      // Кастрюля на голове
      hat = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.27, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 }));
      hat.position.y = 1.72;
    } else if (out.hat === 2) {
      // Колпак
      hat = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.48, 12), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
      hat.position.y = 1.85;
    } else if (out.hat === 3) {
      // Шапка-ушанка
      hat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.32, 0.52), new THREE.MeshStandardMaterial({ color: 0x78350f }));
      hat.position.y = 1.66;
    } else {
      // Фуражка
      hat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
      hat.position.y = 1.7;
    }

    // УФ-подсветка улик на подозреваемом
    const uvGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 20),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    uvGlow.rotation.x = -Math.PI / 2;
    uvGlow.position.y = 0.04;
    uvGlow.visible = false;

    // 3D табличка с именем над головой
    const lblCv = document.createElement('canvas');
    lblCv.width = 256;
    lblCv.height = 64;
    const lblTex = new THREE.CanvasTexture(lblCv);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: lblTex, transparent: true }));
    sprite.scale.set(1.7, 0.42, 1);
    sprite.position.y = 2.18;

    g.add(body, head, eyeL, eyeR, hat, uvGlow, sprite);
    scene.add(g);
    charMeshes.push({ group: g, uvGlow, sprite, lblCv, lblTex, lastText: '' });
  }

  function updateNameTag(idx, text, subColor = '#ffffff') {
    const cm = charMeshes[idx];
    const key = text + subColor;
    if (cm.lastText === key) return;
    cm.lastText = key;
    const ctx = cm.lblCv.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 12);
    ctx.fill();
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = subColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);
    cm.lblTex.needsUpdate = true;
  }

  // ==================== СОСТОЯНИЕ ИГРЫ И СЕТИ ====================
  let mode = 'menu'; // 'menu' | 'lobby' | 'play' | 'over'
  let isHost = false;
  let isSolo = false;
  let mySlot = -1;
  let roomCode = '';
  let lobbyPlayers = []; // [{uid, name}]
  let state = null;
  let currentTool = 0;
  let draggingId = -1;
  let pitch = 0, yaw = 0;
  let keys = {};
  let joyVec = { x: 0, y: 0 };
  let botMemory = [];

  const uid = 'u' + Math.random().toString(36).slice(2, 10);
  const playerName = () => ($('#nm').value.trim() || 'Игрок' + (1 + R(99))).slice(0, 14);
  const myChar = () => (state && state.chars && mySlot >= 0) ? state.chars[mySlot] : null;

  // WebSocket Supabase Realtime
  let ws = null, hbTimer = null, sendRaw = null, refCounter = 0;
  const nextRef = () => String(++refCounter);

  function closeNet() {
    clearInterval(hbTimer);
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(); } catch (e) {}
      ws = null;
    }
    sendRaw = null;
  }

  function connectChannel(code, onReady, onPayload) {
    closeNet();
    const topic = 'realtime:detective3d-' + code;
    const joinRef = nextRef();
    const timeout = setTimeout(() => {
      closeNet();
      $('#er').textContent = 'Нет ответа от сервера. Проверь интернет или выключи VPN.';
      setBtnsDisabled(false);
    }, 10000);

    ws = new WebSocket(SUPABASE_URL.replace(/^http/i, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(SUPABASE_KEY) + '&vsn=1.0.0');
    ws.onopen = () => {
      ws.send(JSON.stringify({
        topic,
        event: 'phx_join',
        payload: { config: { broadcast: { ack: false, self: false }, presence: { key: uid }, private: false }, access_token: SUPABASE_KEY },
        ref: joinRef,
        join_ref: joinRef
      }));
      hbTimer = setInterval(() => {
        if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: nextRef() }));
      }, 25000);
    };
    ws.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && m.ref === joinRef) {
        clearTimeout(timeout);
        if (m.payload && m.payload.status === 'ok') {
          sendRaw = obj => {
            if (ws && ws.readyState === 1) {
              ws.send(JSON.stringify({ topic, event: 'broadcast', payload: { type: 'broadcast', event: 'msg', payload: obj }, ref: nextRef(), join_ref: joinRef }));
            }
          };
          onReady();
        } else {
          $('#er').textContent = 'Сервер отклонил подключение.';
          setBtnsDisabled(false);
        }
      } else if (m.event === 'broadcast' && m.payload && m.payload.event === 'msg') {
        onPayload(m.payload.payload);
      }
    };
    ws.onerror = () => {
      clearTimeout(timeout);
      $('#er').textContent = 'Ошибка соединения с сервером.';
      setBtnsDisabled(false);
    };
  }

  function setBtnsDisabled(b) {
    $('#btn-host').disabled = b;
    $('#btn-join').disabled = b;
  }

  function addFeed(text) {
    const f = $('#feed');
    const div = document.createElement('div');
    div.className = 'feed-line';
    div.textContent = text;
    f.appendChild(div);
    while (f.children.length > 4) f.removeChild(f.firstChild);
    setTimeout(() => div.remove(), 6500);
  }

  function showBanner(text, color = 'rgba(193, 18, 31, 0.92)') {
    const b = $('#banner');
    b.textContent = text;
    b.style.background = color;
    b.hidden = false;
    clearTimeout(b._t);
    b._t = setTimeout(() => { b.hidden = true; }, 3800);
  }

  // ==================== ЛОББИ И СТАРТ МАТЧА ====================
  function renderLobby() {
    $('#menu').hidden = true;
    $('#lobby').hidden = false;
    $('#gameover').hidden = true;
    $('#hud').hidden = true;
    $('#room-code').textContent = roomCode;
    $('#player-list').innerHTML = lobbyPlayers.map((p, idx) =>
      `<div class="pitem"><span>${esc(p.name)}</span><span>${idx === 0 ? '👑 Хост' : 'Игрок #' + (idx + 1)}</span></div>`
    ).join('');
    $('#host-controls').hidden = !isHost;
    $('#wait-msg').hidden = isHost;
  }

  $('#btn-host').onclick = () => {
    $('#er').textContent = '';
    setBtnsDisabled(true);
    isSolo = false;
    isHost = true;
    mySlot = 0;
    roomCode = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[R(31)]).join('');
    lobbyPlayers = [{ uid, name: playerName() }];

    connectChannel(roomCode, () => {
      setBtnsDisabled(false);
      mode = 'lobby';
      renderLobby();
    }, handleNetMessage);
  };

  $('#btn-join').onclick = () => {
    const c = $('#cd').value.trim().toUpperCase();
    if (c.length < 4) { $('#er').textContent = 'Введи код комнаты из 4 символов.'; return; }
    $('#er').textContent = '';
    setBtnsDisabled(true);
    isSolo = false;
    isHost = false;
    roomCode = c;

    connectChannel(roomCode, () => {
      const hello = () => sendRaw && sendRaw({ t: 'hello', uid, name: playerName() });
      hello();
      let tries = 0;
      const iv = setInterval(() => {
        if (mode !== 'menu' || ++tries > 8) {
          clearInterval(iv);
          if (mode === 'menu') {
            setBtnsDisabled(false);
            $('#er').textContent = 'Комната не найдена.';
          }
          return;
        }
        hello();
      }, 1000);
    }, handleNetMessage);
  };

  $('#btn-share').onclick = () => {
    const url = location.href.split('#')[0] + '#' + roomCode;
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Ссылка с кодом скопирована!'));
  };

  if (location.hash.length === 5) $('#cd').value = location.hash.slice(1).toUpperCase();

  function startSolo(wantedRole) {
    isSolo = true;
    isHost = true;
    mySlot = 0;
    lobbyPlayers = [{ uid, name: playerName() }];
    initMatch(wantedRole);
  }

  $('#btn-solo-killer').onclick = () => startSolo('killer');
  $('#btn-solo-det').onclick = () => startSolo('detective');
  $('#btn-start').onclick = () => isHost && initMatch(null);
  $('#btn-restart').onclick = () => isHost && initMatch(isSolo && myChar() ? myChar().role : null);
  $('#btn-exit').onclick = () => {
    closeNet();
    mode = 'menu';
    $('#gameover').hidden = true;
    $('#hud').hidden = true;
    $('#lobby').hidden = true;
    $('#menu').hidden = false;
    if (document.pointerLockElement) document.exitPointerLock();
  };

  function initMatch(forcedMyRole) {
    const humans = lobbyPlayers.slice(0, 4);
    const total = 5;
    const roles = new Array(total).fill('guest');

    if (forcedMyRole === 'killer') {
      roles[0] = 'killer';
      roles[1] = 'detective';
    } else if (forcedMyRole === 'detective') {
      roles[0] = 'detective';
      roles[1] = 'killer';
    } else if (humans.length === 1) {
      roles[0] = 'killer';
      roles[1] = 'detective';
    } else {
      const idxs = humans.map((_, i) => i).sort(() => Math.random() - 0.5);
      roles[idxs[0]] = 'killer';
      roles[idxs[1]] = 'detective';
    }

    // Безопасные точки спавна в центре каждой комнаты (вдали от стен, столов и тайников)
    const houseSpawns = [
      { x: 2.5 * TILE, z: 3.8 * TILE },   // Кухня (свободная зона у двери)
      { x: 13.5 * TILE, z: 2.5 * TILE },  // Ванная
      { x: 9.0 * TILE, z: 6.5 * TILE },   // Центральный холл
      { x: 3.5 * TILE, z: 10.5 * TILE },  // Гостиная
      { x: 14.0 * TILE, z: 10.5 * TILE }  // Спальня
    ];

    const usedBots = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    const chars = [];
    botMemory = [];

    for (let i = 0; i < total; i++) {
      const isHuman = i < humans.length;
      const r = roles[i];
      const sp = r === 'detective'
        ? { x: 9.0 * TILE, z: 14.2 * TILE }
        : houseSpawns[i % houseSpawns.length];

      chars.push({
        id: i,
        uid: isHuman ? humans[i].uid : 'bot_' + i,
        name: isHuman ? humans[i].name : usedBots[i % usedBots.length],
        isBot: !isHuman,
        role: r,
        alive: true,
        hiddenIn: -1,
        x: sp.x,
        z: sp.z,
        yaw: 0,
        uvTimer: 0
      });

      botMemory.push({ tx: sp.x, tz: sp.z, wait: 1 + Math.random() * 2, chatTimer: 4 + Math.random() * 8 });
    }

    state = {
      phase: 'hide', // 'hide' (40s) -> 'search' (150s)
      timer: 40,
      chars,
      spots: SPOTS_DEF.map(s => ({ id: s.id, name: s.name, bodyId: -1, opened: false })),
      puddles: [],
      arrestsLeft: 2,
      killsCount: 0,
      cleanedCount: 0,
      winSide: '',
      winReason: ''
    };

    draggingId = -1;
    currentTool = 0;
    enterPlayMode();
    if (!isSolo && sendRaw) {
      sendRaw({ t: 'start', state });
    }
  }

  function enterPlayMode() {
    mode = 'play';
    $('#menu').hidden = true;
    $('#lobby').hidden = true;
    $('#gameover').hidden = true;
    $('#hud').hidden = false;

    const me = myChar();
    if (me) {
      yaw = me.yaw;
      pitch = 0;
      const rb = $('#role-badge');
      rb.className = 'role ' + me.role;
      rb.textContent = me.role === 'killer' ? '🔪 УБИЙЦА' : me.role === 'detective' ? '🕵️ СЛЕДОВАТЕЛЬ' : '😱 ГОСТЬ';
      if (me.role === 'killer') {
        showBanner('Выруби гостя сковородкой [E], спрячь в шкаф/холодильник и вытри следы!');
      } else if (me.role === 'detective') {
        showBanner('Жди ордер 40 сек у машины! Слушай звуки из дома.', 'rgba(29, 108, 224, 0.92)');
      } else {
        showBanner('Ты гость вечеринки! Выживи и помоги следователю вычислить убийцу.', 'rgba(46, 139, 87, 0.92)');
      }
    }
    sfxSiren();
    buildToolbar();
  }

  function buildToolbar() {
    const me = myChar();
    const tb = $('#toolbar');
    if (!me) { tb.innerHTML = ''; return; }
    if (me.role === 'killer') {
      const items = [
        ['1', '🍳 Сковородка', 'Вырубить [E]'],
        ['2', '🎒 Мешок', 'Тащить / прятать [E]'],
        ['3', '🧹 Швабра', 'Вытереть лужу [E]']
      ];
      tb.innerHTML = items.map((it, idx) =>
        `<div class="tool ${currentTool === idx ? 'active' : ''}" data-idx="${idx}">${it[1]}<small>${it[2]}</small></div>`
      ).join('');
    } else if (me.role === 'detective') {
      const items = [
        ['1', '🔦 Фонарик', 'Обычный свет'],
        ['2', '🟣 УФ-сканер', 'Следы и отпечатки']
      ];
      tb.innerHTML = items.map((it, idx) =>
        `<div class="tool ${currentTool === idx ? 'active' : ''}" data-idx="${idx}">${it[1]}<small>${it[2]}</small></div>`
      ).join('');
    } else {
      tb.innerHTML = `<div class="tool active">😱 Паника<small>Следи за подозрительными</small></div>`;
    }
    tb.querySelectorAll('.tool[data-idx]').forEach(el => {
      el.onclick = () => {
        currentTool = Number(el.dataset.idx);
        buildToolbar();
      };
    });
  }

  // ==================== СЕТЕВЫЕ СООБЩЕНИЯ ====================
  function handleNetMessage(d) {
    if (!d) return;
    if (isHost) {
      if (d.t === 'hello' && mode === 'lobby') {
        let idx = lobbyPlayers.findIndex(p => p.uid === d.uid);
        if (idx === -1) {
          if (lobbyPlayers.length >= 4) return;
          idx = lobbyPlayers.push({ uid: d.uid, name: esc(d.name) }) - 1;
        }
        sendRaw({ t: 'welcome', to: d.uid, slot: idx, players: lobbyPlayers });
        renderLobby();
      } else if (d.t === 'move' && mode === 'play' && state && state.chars[d.slot]) {
        const c = state.chars[d.slot];
        c.x = d.x;
        c.z = d.z;
        c.yaw = d.yaw;
      } else if (d.t === 'act' && mode === 'play') {
        performAction(d.slot, d.kind, d.tool);
      }
    } else {
      if (d.t === 'welcome' && d.to === uid) {
        mySlot = d.slot;
        lobbyPlayers = d.players;
        mode = 'lobby';
        renderLobby();
      } else if (d.t === 'start') {
        state = d.state;
        enterPlayMode();
      } else if (d.t === 'sync' && state) {
        Object.assign(state, d.state);
        if (state.phase === 'over' && mode !== 'over') showGameOver();
      } else if (d.t === 'event') {
        addFeed(d.text);
        if (d.sfx === 'bonk') sfxBonk();
        if (d.sfx === 'siren') sfxSiren();
        if (d.sfx === 'found') sfxFound();
      }
    }
  }

  function broadcastEvent(text, sfx = '') {
    addFeed(text);
    if (sfx === 'bonk') sfxBonk();
    if (sfx === 'siren') sfxSiren();
    if (sfx === 'found') sfxFound();
    if (!isSolo && isHost && sendRaw) sendRaw({ t: 'event', text, sfx });
  }

  // ==================== ИГРОВАЯ ЛОГИКА (ХОСТ) ====================
  function spawnPuddle(x, z, uvOnly = false) {
    state.puddles.push({ id: Math.random().toString(36).slice(2, 9), x, z, uvOnly });
    if (state.puddles.length > 35) state.puddles.shift();
  }

  function getNearbyTarget(actor) {
    let bestSpot = null, bestSpotDist = 2.6;
    for (const sp of SPOTS_DEF) {
      const d = Math.hypot(actor.x - sp.gx * TILE, actor.z - sp.gz * TILE);
      if (d < bestSpotDist) { bestSpotDist = d; bestSpot = sp; }
    }

    let bestChar = null, bestCharDist = 2.3;
    for (const c of state.chars) {
      if (c.id === actor.id || c.hiddenIn >= 0) continue;
      const d = Math.hypot(actor.x - c.x, actor.z - c.z);
      if (d < bestCharDist) { bestCharDist = d; bestChar = c; }
    }

    let bestPuddle = null, bestPuddleDist = 1.9;
    for (const p of state.puddles) {
      if (p.uvOnly) continue;
      const d = Math.hypot(actor.x - p.x, actor.z - p.z);
      if (d < bestPuddleDist) { bestPuddleDist = d; bestPuddle = p; }
    }

    return { spot: bestSpot, char: bestChar, puddle: bestPuddle };
  }

  function performAction(slot, kind, toolUsed) {
    if (!isHost || !state || state.phase === 'over') return;
    const actor = state.chars[slot];
    if (!actor || !actor.alive) return;

    const near = getNearbyTarget(actor);

    // 1. Действия УБИЙЦЫ
    if (actor.role === 'killer') {
      if (kind === 'e') {
        // Если уже тащим тело и рядом тайник — прячем!
        if (draggingId >= 0 && near.spot) {
          const spState = state.spots[near.spot.id];
          if (spState.bodyId === -1) {
            const victim = state.chars[draggingId];
            victim.hiddenIn = near.spot.id;
            spState.bodyId = victim.id;
            draggingId = -1;
            actor.uvTimer = 14;
            sfxHide();
            broadcastEvent(`📦 Убийца спрятал улику в: ${near.spot.name}!`);
            return;
          }
        }
        // Если уже тащим тело — бросить на пол
        if (draggingId >= 0) {
          draggingId = -1;
          toast('Мешок с телом оставлен на полу');
          return;
        }
        // Инструмент 0: Сковородка
        if (toolUsed === 0 && near.char && near.char.alive && near.char.role !== 'detective') {
          near.char.alive = false;
          state.killsCount++;
          actor.uvTimer = 18;
          spawnPuddle(near.char.x, near.char.z, false);
          spawnPuddle(near.char.x + 0.5, near.char.z - 0.3, false);
          broadcastEvent(`🍳 БОНК! Кто-то вырубил беднягу (${near.char.name})!`, 'bonk');
          return;
        }
        // Инструмент 1: Мешок (подобрать лежачее тело)
        if (toolUsed === 1 && near.char && !near.char.alive && near.char.hiddenIn === -1) {
          draggingId = near.char.id;
          actor.uvTimer = 14;
          toast(`Тащим: ${near.char.name}. Подойди к шкафу или холодильнику и нажми [E]!`);
          return;
        }
        // Инструмент 2: Швабра (стереть лужу)
        if (toolUsed === 2 && near.puddle) {
          state.puddles = state.puddles.filter(p => p.id !== near.puddle.id);
          state.cleanedCount++;
          sfxMop();
          toast('🧹 Лужа вытерта!');
          return;
        }
      }
    }

    // 2. Действия СЛЕДОВАТЕЛЯ
    if (actor.role === 'detective' && state.phase === 'search') {
      if (kind === 'e' && near.spot) {
        const spState = state.spots[near.spot.id];
        spState.opened = true;
        if (spState.bodyId >= 0) {
          const victim = state.chars[spState.bodyId];
          victim.hiddenIn = -1;
          victim.x = near.spot.gx * TILE;
          victim.z = near.spot.gz * TILE + 1.1;
          spState.bodyId = -1;
          broadcastEvent(`😱 НАЙДЕНА УЛИКА! В тайнике (${near.spot.name}) лежал ${victim.name}!`, 'found');
        } else {
          toast(`Пусто: ${near.spot.name} чист.`);
        }
        return;
      }

      if (kind === 'f' && near.char && near.char.alive) {
        if (near.char.role === 'killer') {
          finishMatch('detective', `Следователь ${actor.name} поймал с поличным убийцу (${near.char.name})!`);
        } else {
          state.arrestsLeft--;
          broadcastEvent(`🚓 Ошибка! ${near.char.name} оказался невинным гостем! Осталось попыток: ${state.arrestsLeft}`, 'siren');
          if (state.arrestsLeft <= 0) {
            const killer = state.chars.find(c => c.role === 'killer');
            finishMatch('killer', `Следователь арестовал всех невиновных! Убийца (${killer.name}) ушёл безнаказанным!`);
          }
        }
      }
    }
  }

  function finishMatch(winSide, winReason) {
    state.phase = 'over';
    state.winSide = winSide;
    state.winReason = winReason;
    if (!isSolo && isHost && sendRaw) sendRaw({ t: 'sync', state });
    showGameOver();
  }

  function showGameOver() {
    mode = 'over';
    if (document.pointerLockElement) document.exitPointerLock();
    $('#hud').hidden = true;
    $('#gameover').hidden = false;

    const killer = state.chars.find(c => c.role === 'killer');
    const det = state.chars.find(c => c.role === 'detective');
    $('#win-badge').textContent = state.winSide === 'detective' ? '🕵️ ПОБЕДА СЛЕДОВАТЕЛЯ' : '🔪 ПОБЕДА УБИЙЦЫ';
    $('#win-title').textContent = state.winSide === 'detective' ? 'ДЕЛО РАСКРЫТО!' : 'ИДЕАЛЬНОЕ ПРЕСТУПЛЕНИЕ!';
    $('#win-desc').textContent = state.winReason;
    $('#win-stats').innerHTML = `
      <div>🔪 <b>Убийца:</b> ${esc(killer ? killer.name : '-')}</div>
      <div>🕵️ <b>Следователь:</b> ${esc(det ? det.name : '-')}</div>
      <div>🍳 <b>Вырублено гостей:</b> ${state.killsCount}</div>
      <div>🧹 <b>Вытерто луж шваброй:</b> ${state.cleanedCount}</div>
    `;
    $('#btn-restart').hidden = !isHost;
  }

  // ==================== ФИЗИКА СТОЛКНОВЕНИЙ И ИИ БОТОВ ====================
  function canWalk(nx, nz, allowOutside) {
    const r = 0.42;
    if (nx < TILE + r || nx > (MAP_W - 1) * TILE - r || nz < TILE + r || nz > (MAP_H - 0.5) * TILE - r) return false;
    // Дверной проём на улицу закрыт в Фазе 1 для следователя, и боты не выходят на улицу
    if (!allowOutside && nz > 12.1 * TILE) return false;
    if (state && state.phase === 'hide' && nz > 12.1 * TILE && nz < 12.9 * TILE) return false;

    for (const b of wallBoxes) {
      const cx = clamp(nx, b.minX, b.maxX);
      const cz = clamp(nz, b.minZ, b.maxZ);
      if (Math.hypot(nx - cx, nz - cz) < r) return false;
    }
    return true;
  }

  function stepBots(dt) {
    if (!isHost || !state || state.phase === 'over') return;
    const roomCenters = [
      { x: 2.5 * TILE, z: 3.8 * TILE },
      { x: 13.5 * TILE, z: 2.5 * TILE },
      { x: 9.0 * TILE, z: 6.5 * TILE },
      { x: 3.5 * TILE, z: 10.5 * TILE },
      { x: 14.0 * TILE, z: 10.5 * TILE }
    ];

    for (const c of state.chars) {
      if (!c.isBot || !c.alive) continue;
      const mem = botMemory[c.id];

      // Если бот-убийца в соло-режиме за Следователя
      if (c.role === 'killer' && state.phase === 'hide') {
        const targetGuest = state.chars.find(g => g.role === 'guest' && g.alive);
        if (targetGuest) {
          const dx = targetGuest.x - c.x, dz = targetGuest.z - c.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.3) {
            const nx = c.x + (dx / dist) * 3.1 * dt;
            const nz = c.z + (dz / dist) * 3.1 * dt;
            if (canWalk(nx, c.z, false)) c.x = nx;
            if (canWalk(c.x, nz, false)) c.z = nz;
            c.yaw = Math.atan2(dx, dz);
          } else {
            performAction(c.id, 'e', 0);
            // Сразу спрятать в случайный пустой тайник для динамики
            const emptySpot = state.spots.find(s => s.bodyId === -1);
            if (emptySpot) {
              targetGuest.hiddenIn = emptySpot.id;
              emptySpot.bodyId = targetGuest.id;
              c.uvTimer = 18;
              broadcastEvent(`📦 Кто-то запер дверь шкафа в комнате…`);
            }
          }
          continue;
        }
      }

      // Если бот-следователь в соло-режиме за Убийцу
      if (c.role === 'detective' && state.phase === 'hide') continue;

      mem.wait -= dt;
      if (mem.wait <= 0 || Math.hypot(mem.tx - c.x, mem.tz - c.z) < 0.7) {
        const pick = roomCenters[R(roomCenters.length)];
        mem.tx = pick.x + (Math.random() - 0.5) * 2.2;
        mem.tz = pick.z + (Math.random() - 0.5) * 2.2;
        mem.wait = 2.0 + Math.random() * 3.5;
      }

      const dx = mem.tx - c.x, dz = mem.tz - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.2) {
        const spd = c.role === 'detective' ? 2.7 : 2.1;
        const nx = c.x + (dx / dist) * spd * dt;
        const nz = c.z + (dz / dist) * spd * dt;
        if (canWalk(nx, c.z, false)) c.x = nx;
        if (canWalk(c.x, nz, false)) c.z = nz;
        c.yaw = Math.atan2(dx, dz);
      }

      // Если бот-следователь набрёл на убийцу с УФ-следами или рядом с телом
      if (c.role === 'detective' && state.phase === 'search' && Math.random() < dt * 0.25) {
        const killer = state.chars.find(k => k.role === 'killer');
        if (killer && Math.hypot(killer.x - c.x, killer.z - c.z) < 2.2 && (killer.uvTimer > 0 || state.timer < 25)) {
          finishMatch('detective', `Детектив-бот вычислил убийцу (${killer.name}) по УФ-следам на ботинках!`);
        }
      }
    }
  }

  // ==================== УПРАВЛЕНИЕ ИГРОКОМ ====================
  const canvas = $('#c');
  canvas.addEventListener('click', () => {
    if (mode === 'play' && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
  });

  document.addEventListener('mousemove', e => {
    if (document.pointerLockElement === canvas && mode === 'play') {
      yaw -= e.movementX * 0.0024;
      pitch = clamp(pitch - e.movementY * 0.0022, -1.1, 1.1);
    }
  });

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (mode !== 'play') return;
    if (e.code === 'Digit1') { currentTool = 0; buildToolbar(); }
    if (e.code === 'Digit2') { currentTool = 1; buildToolbar(); }
    if (e.code === 'Digit3') { currentTool = 2; buildToolbar(); }
    if (e.code === 'KeyE') triggerAction('e');
    if (e.code === 'KeyF') triggerAction('f');
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  // Тач-джойстик
  const joyZone = $('#joy-zone'), joyStick = $('#joy-stick');
  joyZone.addEventListener('touchmove', e => {
    e.preventDefault();
    const r = joyZone.getBoundingClientRect();
    const t = e.touches[0];
    const dx = clamp((t.clientX - (r.left + 55)) / 40, -1, 1);
    const dy = clamp((t.clientY - (r.top + 55)) / 40, -1, 1);
    joyVec = { x: dx, y: dy };
    joyStick.style.transform = `translate(${dx * 30}px, ${dy * 30}px)`;
  }, { passive: false });
  joyZone.addEventListener('touchend', () => {
    joyVec = { x: 0, y: 0 };
    joyStick.style.transform = 'translate(0,0)';
  });

  let lastTouchX = null;
  canvas.addEventListener('touchstart', e => { lastTouchX = e.touches[0].clientX; });
  canvas.addEventListener('touchmove', e => {
    if (lastTouchX !== null && mode === 'play') {
      const dx = e.touches[0].clientX - lastTouchX;
      yaw -= dx * 0.006;
      lastTouchX = e.touches[0].clientX;
    }
  });
  $('#t-act').onclick = () => triggerAction('e');
  $('#t-arr').onclick = () => triggerAction('f');
  $('#btn-mute').onclick = () => {
    muted = !muted;
    $('#btn-mute').textContent = muted ? '🔇' : '🔊';
  };

  function triggerAction(kind) {
    if (mode !== 'play' || !state) return;
    if (isHost) performAction(mySlot, kind, currentTool);
    else if (sendRaw) sendRaw({ t: 'act', slot: mySlot, kind, tool: currentTool });
  }

  // ==================== ГЛАВНЫЙ ЦИКЛ (60 FPS) ====================
  let lastTime = performance.now();
  let secAcc = 0, syncAcc = 0, uvStepAcc = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    // Мигалка полицейской машины
    const sPulse = Math.sin(now * 0.012);
    sirenRed.intensity = sPulse > 0 ? 3.2 : 0.1;
    sirenBlue.intensity = sPulse < 0 ? 3.2 : 0.1;

    if (mode === 'play' && state) {
      const me = myChar();

      // Таймер раунда и ИИ на хосте
      if (isHost && state.phase !== 'over') {
        secAcc += dt;
        if (secAcc >= 1) {
          secAcc -= 1;
          state.timer--;
          for (const c of state.chars) {
            if (c.uvTimer > 0) c.uvTimer--;
          }
          if (state.timer <= 0) {
            if (state.phase === 'hide') {
              state.phase = 'search';
              state.timer = 150;
              frontDoor.visible = false;
              broadcastEvent('🚨 ОРДЕР ПОЛУЧЕН! Следователь заходит в дом!', 'siren');
              if (me && me.role === 'detective') {
                showBanner('Дверь открыта! Ищи улики и проверяй тайники [E]!', 'rgba(29, 108, 224, 0.94)');
              }
            } else {
              const killer = state.chars.find(c => c.role === 'killer');
              finishMatch('killer', `Время вышло! Следователь не успел раскрыть дело. Убийца: ${killer ? killer.name : ''}.`);
            }
          }
        }
        stepBots(dt);
      }

      frontDoor.visible = state.phase === 'hide';

      // Движение локального игрока
      if (me && me.alive) {
        let forward = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - joyVec.y;
        let strafe = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) + joyVec.x;
        const len = Math.hypot(forward, strafe);
        if (len > 1) { forward /= len; strafe /= len; }

        const speed = (keys['ShiftLeft'] ? 4.8 : 3.3) * (draggingId >= 0 ? 0.72 : 1.0);
        const sin = Math.sin(yaw), cos = Math.cos(yaw);
        const vx = (-sin * forward + cos * strafe) * speed * dt;
        const vz = (-cos * forward - sin * strafe) * speed * dt;

        const allowOut = me.role === 'detective' || state.phase === 'search';
        if (canWalk(me.x + vx, me.z, allowOut)) me.x += vx;
        if (canWalk(me.x, me.z + vz, allowOut)) me.z += vz;
        me.yaw = yaw;

        // Если убийца с УФ-следами бегает, оставляет невидимые УФ-отпечатки
        if (isHost && me.uvTimer > 0 && len > 0.1) {
          uvStepAcc += dt;
          if (uvStepAcc > 0.65) {
            uvStepAcc = 0;
            spawnPuddle(me.x, me.z, true);
          }
        }

        // Если тащим тело — оно следует за убийцей
        if (draggingId >= 0 && state.chars[draggingId]) {
          state.chars[draggingId].x = me.x - Math.sin(yaw) * 0.85;
          state.chars[draggingId].z = me.z - Math.cos(yaw) * 0.85;
        }

        // Камера от первого лица (обнуляем rotation.z, чтобы убрать наклон после lookAt в меню)
        const bob = len > 0.1 ? Math.sin(now * 0.012) * 0.04 : 0;
        camera.position.set(me.x, 1.58 + bob, me.z);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');

        // Свет фонарика / УФ-сканера
        const isDet = me.role === 'detective';
        const isUV = isDet && currentTool === 1;
        flashLight.visible = isDet || state.phase === 'hide';
        flashLight.color.setHex(isUV ? 0x9333ea : 0xfff4d6);
        flashLight.intensity = isUV ? 3.2 : (isDet ? 2.4 : 0.7);
        flashLight.position.copy(camera.position);
        const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
        flashTarget.position.copy(camera.position).add(dir.multiplyScalar(5));

        // Подсказки контекстного взаимодействия [E] и [F]
        const near = getNearbyTarget(me);
        const pr = $('#prompt');
        const ap = $('#arrest-prompt');
        pr.hidden = true;
        ap.hidden = true;

        if (me.role === 'killer') {
          if (draggingId >= 0 && near.spot && state.spots[near.spot.id].bodyId === -1) {
            pr.textContent = `[E] Спрятать тело в: ${near.spot.name}`;
            pr.hidden = false;
          } else if (currentTool === 0 && near.char && near.char.alive && near.char.role !== 'detective') {
            pr.textContent = `[E] Вырубить сковородкой: ${near.char.name}`;
            pr.hidden = false;
          } else if (currentTool === 1 && near.char && !near.char.alive && near.char.hiddenIn === -1) {
            pr.textContent = `[E] Засунуть в мешок: ${near.char.name}`;
            pr.hidden = false;
          } else if (currentTool === 2 && near.puddle) {
            pr.textContent = `[E] Вытереть улику шваброй`;
            pr.hidden = false;
          }
        } else if (me.role === 'detective' && state.phase === 'search') {
          if (near.spot) {
            pr.textContent = `[E] Обыскать: ${near.spot.name}`;
            pr.hidden = false;
          }
          if (near.char && near.char.alive) {
            ap.textContent = `[F] Арестовать: ${near.char.name} (попыток: ${state.arrestsLeft})`;
            ap.hidden = false;
          }
        }

        // Обновляем HUD
        $('#timer').textContent = Math.max(0, state.timer);
        $('#phase-text').textContent = state.phase === 'hide' ? 'Фаза 1: Заметаем следы' : 'Фаза 2: Расследование';
        $('#status-right').textContent = me.role === 'detective'
          ? `Попыток ареста: ${state.arrestsLeft}`
          : `Вырублено: ${state.killsCount} | Убрано: ${state.cleanedCount}`;
      }

      // Отрисовка 3D-персонажей
      const isUVActive = me && me.role === 'detective' && currentTool === 1;
      for (let i = 0; i < state.chars.length; i++) {
        const c = state.chars[i];
        const cm = charMeshes[i];
        if (!c || c.hiddenIn >= 0 || i === mySlot) {
          cm.group.visible = false;
          continue;
        }
        cm.group.visible = true;
        cm.group.position.set(c.x, 0, c.z);
        if (c.alive) {
          cm.group.rotation.set(0, c.yaw + Math.PI, 0);
          updateNameTag(i, c.name, '#ffffff');
        } else {
          // Вырубленный персонаж лежит на полу
          cm.group.rotation.set(Math.PI / 2, 0, c.yaw);
          cm.group.position.y = 0.35;
          updateNameTag(i, `💤 ${c.name} (без сознания)`, '#fca5a5');
        }
        cm.uvGlow.visible = isUVActive && c.uvTimer > 0 && c.alive;
      }

      syncPuddles(state.puddles);

      // Синхронизация по сети (15 Гц)
      syncAcc += dt;
      if (!isSolo && sendRaw && syncAcc >= 0.066) {
        syncAcc = 0;
        if (isHost) {
          sendRaw({ t: 'sync', state });
        } else if (me) {
          sendRaw({ t: 'move', slot: mySlot, x: me.x, z: me.z, yaw: me.yaw });
        }
      }
    } else {
      // Вращение камеры вокруг дома на фоне главного меню
      const ang = now * 0.00025;
      camera.position.set(18 + Math.cos(ang) * 16, 11, 16 + Math.sin(ang) * 16);
      camera.lookAt(18, 1.5, 14);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(loop);
})();
