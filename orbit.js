(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const liquid = "cubic-bezier(.333,0,.667,1)";
  const yearStart = Date.UTC(2027, 0, 1);
  const status = $("#status");
  const timer = $("#countdown");
  const fields = [...document.querySelectorAll(".digits")];
  const greeting = $("#celebrate");
  const cancel = $("#cancel");
  const dialog = $("#zones");
  const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  let selected = "", zone, midnight, timeout, previous, lastMinute;
  let replayUntil = 0;
  let audio, soundOn = false;

  // Read civil time at the target date, including summer time in the southern hemisphere.
  const formatters = new Map();
  function offsetMinutes(id, ms) {
    if (!formatters.has(id)) {
      formatters.set(id, new Intl.DateTimeFormat("en-GB", {
        timeZone:id, year:"numeric", month:"numeric", day:"numeric",
        hour:"numeric", minute:"numeric", hourCycle:"h23"
      }));
    }
    const parts = {};
    for (const {type, value} of formatters.get(id).formatToParts(ms)) parts[type] = Number(value);
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) / 60000
      - Math.floor(ms / 60000);
  }
  function target(id) {
    let instant = yearStart;
    for (let i=0; i<3; i++) {
      const adjusted = yearStart - offsetMinutes(id, instant)*60000;
      if (adjusted === instant) break;
      instant = adjusted;
    }
    return instant;
  }
  const aliases = {
    Mexico_City:"Ciudad de México", New_York:"Nueva York", London:"Londres",
    Los_Angeles:"Los Ángeles", Paris:"París", Berlin:"Berlín", Rome:"Roma",
    Tokyo:"Tokio", Moscow:"Moscú", Seoul:"Seúl", Beijing:"Pekín", Dubai:"Dubái",
    Lisbon:"Lisboa", Havana:"La Habana", Bogota:"Bogotá", Sao_Paulo:"São Paulo",
    Sydney:"Sídney", Panama:"Panamá", Johannesburg:"Johannesburgo", Cairo:"El Cairo",
    Vienna:"Viena", Brussels:"Bruselas", Dublin:"Dublín", Amsterdam:"Ámsterdam",
    Athens:"Atenas", Istanbul:"Estambul", Zurich:"Zúrich", Singapore:"Singapur",
    Asuncion:"Asunción", Canary:"Islas Canarias", Cordoba:"Córdoba",
    Kiev:"Kiev", Kyiv:"Kiev", Shanghai:"Shanghái", Calcutta:"Calcuta", Kolkata:"Calcuta"
  };
  function city(id) {
    const key = id.split("/").pop();
    return aliases[key] || key.replaceAll("_", " ");
  }
  function utc(id, now) {
    const n = offsetMinutes(id, now);
    const minutes = Math.abs(n)%60;
    return "UTC" + (n < 0 ? "−" : "+") + Math.floor(Math.abs(n)/60)
      + (minutes ? ":" + String(minutes).padStart(2,"0") : "");
  }
  function selectZone(id) {
    zone = id || localZone();
    midnight = target(zone);
    selected = id;
    replayUntil = 0;
    lastMinute = previous = undefined;
    $("#city").textContent = !id && zone === "UTC" ? "Hora local" : city(zone);
    status.textContent = "";
    refresh();
  }

  function setDigits(field, number, animate) {
    const text = String(number).padStart(2,"0");
    if (field.dataset.value === text) return;
    field.dataset.value = text;
    field.classList.toggle("long", text.length > 2);
    if (field.children.length !== text.length) {
      field.replaceChildren(...Array.from(text, () => {
        const slot = document.createElement("span");
        slot.className = "digit";
        return slot;
      }));
      animate = false;
    }
    [...field.children].forEach((slot, i) => {
      const old = slot.lastElementChild;
      if (old?.textContent === text[i]) return;
      const next = document.createElement("span");
      next.textContent = text[i];
      if (!animate || reduced.matches || !old) {
        slot.replaceChildren(next);
        return;
      }
      // Orbit's DigitText: keep the cell fixed, displace only the changing glyph.
      old.setAttribute("aria-hidden", "true");
      slot.append(next);
      const clear = {opacity:1,transform:"translateY(0)",filter:"blur(0px)"};
      const soft = {opacity:0,filter:"blur(.065em)"};
      const exit = old.animate([clear,{...soft,transform:"translateY(-22%)"}],
        {duration:165,easing:liquid,fill:"forwards"});
      exit.onfinish = () => old.remove();
      next.animate([{...soft,transform:"translateY(22%)"},clear],{duration:220,easing:liquid});
    });
  }
  function refresh() {
    clearTimeout(timeout);
    const now = Date.now();
    const seconds = Math.max(0, Math.ceil(((replayUntil || midnight)-now)/1000));
    const minute = Math.floor(now/60000);
    if (minute !== lastMinute) {
      lastMinute = minute;
      if (!selected && localZone() !== zone) return selectZone("");
      $("#offset").textContent = utc(zone,now);
    }
    if (seconds !== previous) {
      const running = seconds > 0;
      const returnFocus = document.activeElement === cancel;
      timer.hidden = !running;
      greeting.hidden = running;
      cancel.hidden = !running || !replayUntil;
      if (running) {
        const values = [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,
          Math.floor(seconds/60)%60,seconds%60];
        const units = ["día","hora","minuto","segundo"];
        const remaining = values.map((v,i) => `${v} ${units[i]}${v===1?"":"s"}`).join(", ");
        timer.setAttribute("aria-label",(replayUntil?"Repetición":`Tiempo para 2027 en ${city(zone)}`)+": "+remaining);
        values.forEach((v,i) => setDigits(fields[i],v,previous === seconds+1));
        if (previous === seconds+1 && soundOn) pulse(seconds<=10 ? 1.6 : 1);
      } else {
        replayUntil = 0;
        if (returnFocus) greeting.focus({preventScroll:true});
        status.textContent = "¡Feliz Año Nuevo 2027!";
        if (previous > 0) celebrate();
        else if (previous === undefined) burst();
      }
      previous = seconds;
    }
    if (!document.hidden) {
      const nextUpdate = seconds ? (replayUntil || midnight) - (seconds-1)*1000
        : (minute+1)*60000;
      timeout = setTimeout(refresh, Math.max(0,nextUpdate-Date.now()));
    }
  }

  // A small local collection is also available on browsers predating supportedValuesOf.
  const common = ["Europe/Madrid","America/Mexico_City","America/Buenos_Aires","America/Bogota",
    "America/Lima","America/Santiago","America/Caracas","America/Montevideo","America/New_York",
    "America/Los_Angeles","Europe/London","Asia/Tokyo","Australia/Sydney","Pacific/Honolulu"];
  const available = ["UTC",...(Intl.supportedValuesOf?.("timeZone") || common)];
  const clean = s => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replaceAll("_"," ");
  const places = available.map(id => ({id,label:city(id),match:clean(city(id)+" "+id)}))
    .sort((a,b) => a.label.localeCompare(b.label,"es"));
  const query = $("#query"), choices = $("#choices");
  function showChoices() {
    const needle = clean(query.value.trim());
    const local = localZone();
    const pinned = [{id:"", label:`Hora local · ${city(local)}`,match:clean("hora local "+city(local))}];
    if (selected && !needle) pinned.push({id:selected,label:city(selected),match:""});
    const filtered = pinned.concat(places.filter(p => needle || p.id !== selected))
      .filter(p => p.match.includes(needle));
    const rows = filtered.map(({id,label}) => {
      const row = document.createElement("button");
      row.type = "button";
      row.textContent = label;
      row.dataset.zone = id;
      row.setAttribute("aria-pressed",String(id===selected));
      const offset = document.createElement("small");
      offset.textContent = utc(id || local,Date.now());
      row.append(offset);
      return row;
    });
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.textContent = "No se encontró esa ciudad.";
      rows.push(empty);
    }
    choices.replaceChildren(...rows);
    choices.scrollTop = 0;
  }
  $("#zone").onclick = () => {
    query.value = "";
    showChoices();
    dialog.showModal();
  };
  query.oninput = showChoices;
  $("#close").onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  choices.onclick = event => {
    const row = event.target.closest("button");
    if (!row) return;
    dialog.close();
    clearBurst();
    selectZone(row.dataset.zone);
    enterCountdown();
  };
  function setButton(button,active,label) {
    button.setAttribute("aria-pressed",String(active));
    button.setAttribute("aria-label",label);
    button.title = label;
  }
  // Percussive UI tick with a short decay. Audio is opt-in and local.
  function pulse(strength) {
    if (!audio || !soundOn || document.hidden) return;
    const oscillator = audio.createOscillator(), volume = audio.createGain();
    const t = audio.currentTime;
    oscillator.frequency.setValueAtTime(1040,t);
    oscillator.frequency.exponentialRampToValueAtTime(360,t+.048);
    volume.gain.setValueAtTime(0,t);
    volume.gain.linearRampToValueAtTime(.069*strength,t+.002);
    volume.gain.exponentialRampToValueAtTime(.0001,t+.09*strength);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(t);
    oscillator.stop(t+.1*strength);
  }
  const sound = $("#sound");
  sound.onclick = async () => {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      soundOn = !soundOn;
      if (soundOn) { await audio.resume(); pulse(1.45); }
      else await audio.suspend();
    } catch {
      soundOn = false;
      status.textContent = "Este navegador no permite reproducir el sonido.";
    }
    setButton(sound,soundOn,soundOn?"Silenciar":"Activar sonido");
  };
  const full = $("#full");
  function updateFullscreen() {
    const native = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const active = native || document.body.classList.contains("immersive");
    setButton(full,active,active?"Salir de pantalla completa":"Pantalla completa");
  }
  full.onclick = async () => {
    const root = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else if (document.body.classList.contains("immersive")) {
      document.body.classList.remove("immersive");
    } else {
      try { await (root.requestFullscreen || root.webkitRequestFullscreen).call(root); }
      catch { document.body.classList.add("immersive"); }
    }
    updateFullscreen();
  };
  document.addEventListener("fullscreenchange",updateFullscreen);
  document.addEventListener("webkitfullscreenchange",updateFullscreen);
  document.addEventListener("keydown",event => {
    if (event.key!=="Escape") return;
    if (dialog.open) {
      event.preventDefault();
      dialog.close();
    } else {
      document.body.classList.remove("immersive");
      updateFullscreen();
    }
  });

  function canvasContext(canvas) {
    const ratio = Math.min(2,devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth*ratio);
    canvas.height = Math.round(canvas.clientHeight*ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio,ratio);
    return ctx;
  }
  const stars = $("#stars");
  function starfield() {
    const ctx = canvasContext(stars);
    const w = stars.clientWidth, h = stars.clientHeight;
    let seed = 2027;
    const rand = () => (seed = seed * 16807 % 2147483647)/2147483647;
    for (let i=0;i<w*h/990;i++) {
      const x = rand()*w, y = rand()*h;
      const s = rand()**6;
      ctx.fillStyle = `rgba(229,235,255,${.19+.65*rand()})`;
      ctx.beginPath();
      ctx.arc(x,y,.28+s*.84,0,2*Math.PI);
      ctx.fill();
      if (s>.88) {
        const halo = ctx.createRadialGradient(x,y,0,x,y,5);
        halo.addColorStop(0,"#ecf3ff3f");halo.addColorStop(1,"#c8dcff00");
        ctx.fillStyle=halo; ctx.fillRect(x-5,y-5,10,10);
      }
    }
    const portrait = w/h<.95;
    for (const [a,b,r] of [[.139,portrait ? .227 : .315,10],[.79,.152,7],[.883,portrait ? .631 : .494,12],[.243,.643,6],[.416,.12,5],[.066,.707,6]]) {
      const x=a*w, y=b*h;
      const halo = ctx.createRadialGradient(x,y,0,x,y,r*1.5);
      halo.addColorStop(0,"#fff"); halo.addColorStop(.08,"#f6faff9a");
      halo.addColorStop(.23,"#e1edff21"); halo.addColorStop(1,"#d7e3ff00");
      ctx.fillStyle=halo;ctx.fillRect(x-r*1.5,y-r*1.5,r*3,r*3);
      ctx.fillStyle="#e8eeff94";ctx.beginPath();
      for (let i=0;i<8;i++) {
        const radius = i%2 ? .78 : r;
        ctx.lineTo(x+Math.cos(i*Math.PI/4)*radius, y+Math.sin(i*Math.PI/4)*radius);
      }
      ctx.closePath();ctx.fill();
    }
  }

  const canvas = $("#fireworks");
  let frame;
  function clearBurst() {
    cancelAnimationFrame(frame);
    canvas.width = 0;
  }
  function burst() {
    clearBurst();
    if (reduced.matches || document.hidden) return;
    const ctx = canvasContext(canvas);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const start = performance.now();
    const sparks = [];
    for (const [x,y,delay] of [[.2,.36,0],[.78,.25,320],[.52,.18,630],[.1,.58,960],[.89,.53,1200]]) {
      for (let i=0;i<85;i++) {
        const angle = Math.random()*Math.PI*2, speed = (0.04+Math.random()*.18)*Math.min(w,h);
        sparks.push({x:x*w,y:y*h,delay,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
          duration:900+Math.random()*1100});
      }
    }
    function draw(now) {
      ctx.clearRect(0,0,w,h);
      ctx.strokeStyle = "white";
      ctx.lineCap = "round";
      for (const s of sparks) {
        const t = (now-start-s.delay)/s.duration;
        if (t<0 || t>1) continue;
        const dist=1-Math.exp(-4*t), before=1-Math.exp(-4*Math.max(0,t-.029));
        ctx.globalAlpha=(1-t)**1.35;
        ctx.lineWidth=1.7-t;
        ctx.beginPath();
        ctx.moveTo(s.x+s.vx*before,s.y+s.vy*before+76*(t-.029)**2);
        ctx.lineTo(s.x+s.vx*dist,s.y+s.vy*dist+76*t*t);
        ctx.stroke();
      }
      if (now-start<3300) frame=requestAnimationFrame(draw);
      else clearBurst();
    }
    frame=requestAnimationFrame(draw);
  }
  const island = $(".island");
  const shell = $(".shell");
  function stopEntrance() {
    for (const node of [island,shell,greeting,...timer.children]) {
      node.getAnimations().forEach(animation => animation.cancel());
    }
  }
  function enterCountdown() {
    stopEntrance();
    if (reduced.matches) return;
    // Keep the glass rim round and the digits at their final width throughout.
    const inset = 50*(1-shell.offsetHeight/island.offsetWidth);
    // The drop gains volume first; the wider sweep has a longer braking phase.
    shell.animate([
      {transform:"scale(.44)",opacity:.5},
      {transform:"scale(1)",opacity:1}
    ],{duration:840,easing:"cubic-bezier(.2,.65,.26,1)"});
    shell.animate([
      {inset:`0 ${inset}%`,easing:"cubic-bezier(.52,.015,.23,1)"},
      {inset:"0 -0.42%",offset:.86,easing:liquid},
      {inset:"0 0%"}
    ],{duration:1960});
    const reveal = "cubic-bezier(.25,.08,.16,1)";
    if (timer.hidden) {
      greeting.animate([
        {opacity:0,transform:"translateY(8%)",filter:"blur(5px)"},
        {opacity:1,transform:"none",filter:"blur(0)"}
      ],{duration:1010,delay:880,easing:reveal,fill:"backwards"});
      return;
    }
    // Animate the wrappers so the live DigitText transitions stay independent.
    [...timer.children].forEach((node,i) => {
      const separator=node.classList.contains("colon");
      node.animate([
        {opacity:0,transform:separator?"scale(.75)":"translateY(15%)",filter:"blur(4px)"},
        {opacity:1,transform:"none",filter:"blur(0)"}
      ],{duration:970,delay:885+i*74,easing:reveal,fill:"backwards"});
    });
  }
  function expand() {
    stopEntrance();
    if (reduced.matches) return;
    island.animate([
      {transform:"scale(.66,.91)",opacity:0},
      {transform:"scale(1.018,1.01)",opacity:1,offset:.78},
      {transform:"scale(1)",opacity:1}
    ],{duration:533,easing:"cubic-bezier(.32,.72,0,1)",fill:"backwards"});
  }
  function celebrate() {expand();burst();pulse(2.5);}
  greeting.onclick = () => {
    clearBurst();
    replayUntil = Date.now()+10000;
    status.textContent = "Repetición de los últimos diez segundos.";
    refresh();
    cancel.focus({preventScroll:true});
    expand();
  };
  cancel.onclick = () => {
    stopEntrance();
    replayUntil = 0;
    previous = null;
    refresh();
  };
  // OrbitEntrance.kt: sample the original clock only through word formation.
  const clamp = u => Math.min(1,Math.max(0,u));
  function phase(t,a,b) {
    const u = clamp((t-a)/(b-a));
    return u*u*(3-2*u);
  }
  function damped(u) {
    if (u<=0 || u>=1) return clamp(u);
    const x = 9*(u<.28 ? u*u/.56 : u-.14);
    return 1-Math.exp(-.77*x)*(Math.cos(.64*x)+.77/.64*Math.sin(.64*x))*(1-phase(u,.76,1));
  }
  function formation(t,i) {
    const lag = i*.012;
    const p = clamp((t-.222-lag)/.265);
    const wave = Math.sin(Math.PI*p)**2;
    const angle = p*5.5-i*1.12;
    const shear = .118*wave*Math.cos(angle+.65);
    // Redirect glassDrop's home spring vertically. Measure strain in cap heights.
    const drop = time => 1.25*(damped((time-.16-i*.009)/.344)-1);
    const trail = Math.abs(drop(t)-drop(t-.022));
    const stretch = 1+.24*trail/(.36+trail);
    const x = .067*wave*Math.cos(angle);
    const y = drop(t)+.135*wave*Math.sin(angle);
    return {
      transform:`translate(${x*172/136*100}%,${y*100}%) matrix(${1/stretch},0,${shear},${stretch/(1+.5*shear)},0,0)`,
      filter:`blur(${trail*9}px)`,
      frame:Math.round(47*clamp((t-.278-lag)/.209))
    };
  }
  function arrival() {
    if (reduced.matches || !island.animate) return;
    const figures = $(".figures");
    const sheet = new Image(), preview = new Image();
    let quality = 0;
    preview.src = $('link[as="image"]').href;
    preview.decode().then(() => {quality=Math.max(quality,1);}).catch(()=>{});
    sheet.fetchPriority = "low";
    sheet.src = "assets/formation.webp";
    sheet.decode().then(() => {quality=2;}).catch(()=>{});
    const layers = [...figures.querySelectorAll("img")].map((image,i) => {
      const layer = document.createElement("canvas");
      layer.width=204;
      layer.height=258;
      layer.style.cssText=`left:${i*25}%;width:25%`;
      figures.append(layer);
      image.style.opacity="0";
      const ctx=layer.getContext("2d");
      // Draw the first drop synchronously, even before the first network image.
      const glass=ctx.createLinearGradient(87,65,117,193);
      ["#fff","#65666a","#eee","#222","#070708","#898a90","#fff"].forEach(
        (color,k)=>glass.addColorStop(k/6,color));
      ctx.fillStyle=glass;
      ctx.beginPath();
      ctx.arc(102,129,65,0,Math.PI*2);
      ctx.fill();
      return {image,layer,ctx,last:-1};
    });
    const start=.225;
    const clock = figures.animate([{opacity:.85},{opacity:1,offset:.08},{opacity:1}],
      {duration:4300*(.56-start),easing:"cubic-bezier(.31,.16,.69,.84)"});
    function draw() {
      const progress = clock.effect.getComputedTiming().progress ?? 1;
      const t = start+progress*(.56-start);
      if (reduced.matches || progress>=1) {
        clock.cancel();
        for (const {image,layer} of layers) {layer.remove(); image.style.opacity="";}
        return;
      }
      layers.forEach((item,i) => {
        const {frame,transform,filter} = formation(t,i);
        const {ctx,layer,image} = item;
        const key=quality*48+frame;
        if (quality && key!==item.last) {
          ctx.clearRect(0,0,204,258);
          if (quality===2) {
            ctx.drawImage(sheet,frame%12*204,(i*4+Math.floor(frame/12))*258,204,258,0,0,204,258);
          } else {
            const index=frame*11/47;
            const k=Math.floor(index);
            ctx.globalCompositeOperation="lighter";
            ctx.globalAlpha=1-(index-k);
            ctx.drawImage(preview,k*68,i*86,68,86,0,0,204,258);
            ctx.globalAlpha=index-k;
            if (k<11) ctx.drawImage(preview,(k+1)*68,i*86,68,86,0,0,204,258);
            ctx.globalAlpha=1;
            ctx.globalCompositeOperation="source-over";
          }
          item.last=key;
        }
        layer.style.transform=transform;
        layer.style.filter=filter;
        const handoff=phase(t,.49+i*.012,.52+i*.012);
        image.style.opacity=clamp(handoff*2);
        layer.style.opacity=clamp(2-handoff*2);
      });
      requestAnimationFrame(draw);
    }
    draw();
  }
  new ResizeObserver(starfield).observe(stars);
  window.addEventListener("resize",clearBurst);
  document.addEventListener("visibilitychange",() => {
    if (document.hidden) {clearBurst(); clearTimeout(timeout);}
    else refresh();
  });
  reduced.addEventListener("change",() => {clearBurst();stopEntrance();});
  window.addEventListener("pageshow",refresh);
  selectZone("");
  enterCountdown();
  arrival();
})();
