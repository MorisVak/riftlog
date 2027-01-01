// Runs in headless Chrome for hero-scene.mjs, with the painting in window.ART.
// mask: R depth, G creatures, B sky. crack: R cracks, G their glow, B near a
// creature. float: R the big wall piece, G the small ones, B the hole behind.
// plate: the sky filled in behind those pieces.
window.result = // Runs in a page: returns {mask, view}. mask R=depth(soft) G=creatures(crisp) B=sky ; cracks separate
  (async () => {
    const W = 1600,
      H = 925,
      img = new Image();
    img.src = window.ART;
    await img.decode();
    const mk = (w = W, h = H) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    };
    const c = mk(),
      x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    const poly = (pts) => {
      const m = mk(),
        g = m.getContext("2d", { willReadFrequently: true });
      g.fillStyle = "#fff";
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.fill();
      return g.getImageData(0, 0, W, H).data;
    };
    const P = {
      baron: poly([
        [60, 0],
        [175, 0],
        [150, 60],
        [175, 160],
        [330, 180],
        [345, 70],
        [290, 0],
        [345, 0],
        [425, 130],
        [400, 240],
        [395, 390],
        [335, 500],
        [215, 470],
        [215, 520],
        [345, 545],
        [350, 605],
        [0, 610],
        [0, 300],
        [70, 210],
      ]),
      tail: poly([
        [125, 600],
        [330, 590],
        [600, 665],
        [595, 720],
        [520, 760],
        [340, 750],
        [250, 775],
        [180, 772],
        [120, 700],
      ]),
      cardsL: poly([
        [275, 725],
        [345, 588],
        [575, 650],
        [440, 700],
        [330, 690],
        [290, 725],
        [380, 765],
        [215, 808],
        [185, 770],
      ]),
      crab: poly([
        [800, 555],
        [930, 555],
        [935, 610],
        [1060, 630],
        [1100, 690],
        [1075, 735],
        [1010, 790],
        [970, 790],
        [940, 745],
        [800, 745],
        [755, 752],
        [765, 655],
        [820, 650],
      ]),
      cardsR: poly([
        [1065, 640],
        [1150, 600],
        [1275, 635],
        [1250, 670],
        [1170, 690],
        [1210, 740],
        [1130, 795],
        [1025, 755],
        [1090, 700],
      ]),
      right: poly([
        [1600, 385],
        [1560, 440],
        [1465, 520],
        [1440, 600],
        [1360, 650],
        [1385, 705],
        [1480, 725],
        [1400, 690],
        [1260, 665],
        [1155, 705],
        [1200, 780],
        [1280, 850],
        [1350, 925],
        [1600, 925],
      ]),
    };
    const hsv = (i) => {
      const r = d[i] / 255,
        g = d[i + 1] / 255,
        b = d[i + 2] / 255,
        M = Math.max(r, g, b),
        m = Math.min(r, g, b),
        s = M ? (M - m) / M : 0;
      let h = 0;
      if (M > m) {
        h =
          M === r
            ? ((g - b) / (M - m) + 6) % 6
            : M === g
              ? (b - r) / (M - m) + 2
              : (r - g) / (M - m) + 4;
      }
      return [h * 60, s, M];
    };
    const cr = new Uint8Array(W * H),
      sky = new Uint8Array(W * H);
    for (let p = 0; p < W * H; p++) {
      const i = p * 4,
        y = (p / W) | 0,
        [h, s, v] = hsv(i);
      const blue = h > 215 && h < 275 && s > 0.38,
        green = h > 85 && h < 215 && s > 0.14,
        white = v > 0.72 && s < 0.25;
      if (P.baron[i] && (blue || green || (white && y > 240))) cr[p] = 1;
      if (P.tail[i] && blue) cr[p] = 1;
      if (P.crab[i] && h > 85 && h < 175 && s > 0.3) cr[p] = 1;
      if (P.right[i] && (green || blue || (h > 255 && h < 300 && s > 0.3)))
        cr[p] = 1;
      if (P.cardsL[i] || P.cardsR[i]) cr[p] = 1;
    }
    // close small holes: blur+threshold
    const toC = (a) => {
      const m = mk(),
        g = m.getContext("2d"),
        o = g.createImageData(W, H);
      for (let p = 0; p < W * H; p++) {
        o.data[p * 4] = o.data[p * 4 + 1] = o.data[p * 4 + 2] = a[p] * 255;
        o.data[p * 4 + 3] = 255;
      }
      g.putImageData(o, 0, 0);
      return m;
    };
    const blur = (m, r) => {
      const n = mk(),
        g = n.getContext("2d", { willReadFrequently: true });
      g.drawImage(m, 0, 0);
      g.filter = `blur(${r}px)`;
      g.drawImage(m, 0, 0);
      return n;
    };
    const px = (m) =>
      m.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H)
        .data;
    let big = px(blur(toC(cr), 9));
    const c1 = cr.map((_, p) => (big[p * 4] > 118 ? 1 : 0));
    big = px(blur(toC(c1), 3));
    const creat = c1.map((_, p) => (big[p * 4] > 128 ? 1 : 0));
    // sky: flood fill from the top + window/breach by colour
    for (let p = 0; p < W * H; p++) {
      const y = (p / W) | 0,
        X = p % W,
        [h, s, v] = hsv(p * 4);
      if (
        y < 460 &&
        !creat[p] &&
        !(P.baron[p * 4] && y > 185) &&
        ((v > 0.5 && h > 205 && h < 345 && s > 0.08 && s < 0.55) ||
          (v > 0.66 && s < 0.3 && X > 430 && X < 890 && y > 170 && y < 392))
      )
        sky[p] = 1;
    }
    big = px(blur(toC(sky), 4));
    for (let p = 0; p < W * H; p++)
      sky[p] = big[p * 4] > 140 && !creat[p] ? 1 : 0;
    // floating pieces: what the sky closes in on every side
    const fl = new Uint8Array(W * H),
      info = [];
    for (const [k, sx, sy] of [
      [1, 760, 290],
      [2, 472, 205],
      [3, 496, 254],
      [4, 541, 238],
    ]) {
      const st = [sy * W + sx],
        seen = [];
      let n = 0,
        x0 = W,
        x1 = 0,
        y0 = H,
        y1 = 0;
      if (sky[st[0]]) {
        info.push([k, "seed in sky"]);
        continue;
      }
      while (st.length && n < 200000) {
        const p = st.pop();
        if (fl[p] || sky[p] || creat[p]) continue;
        const X = p % W,
          y = (p / W) | 0;
        if (k === 1 && (X > 882 || y > 372 || X < 505)) continue;
        if (k === 3 && (X < 468 || X > 524 || y < 230 || y > 274)) continue;
        fl[p] = k;
        seen.push(p);
        n++;
        x0 = Math.min(x0, X);
        x1 = Math.max(x1, X);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        if (X) st.push(p - 1);
        if (X < W - 1) st.push(p + 1);
        if (y) st.push(p - W);
        st.push(p + W);
      }
      info.push([k, n, x0, x1, y0, y1]);
    }
    const isl = toC(fl.map((v) => (v === 1 ? 1 : 0))),
      chk = toC(fl.map((v) => (v > 1 ? 1 : 0))),
      hole0 = px(blur(toC(fl.map((v) => (v ? 1 : 0))), 4)),
      hole = fl.map((_, p) => (hole0[p * 4] > 14 ? 1 : 0));
    // the sky behind them: spread from what's around, wide first, then finer
    const plate = mk(),
      pg = plate.getContext("2d", { willReadFrequently: true });
    pg.drawImage(c, 0, 0);
    {
      const only = mk(),
        oq = only.getContext("2d"),
        o = oq.createImageData(W, H),
        ok = px(blur(toC(sky.map((v, p) => (v && !hole[p] ? 1 : 0))), 2));
      for (let p = 0; p < W * H; p++) {
        const i = p * 4;
        for (let q = 0; q < 3; q++) o.data[i + q] = d[i + q];
        o.data[i + 3] = ok[i] > 245 ? 255 : 0;
      }
      oq.putImageData(o, 0, 0);
      const fill = mk(),
        fg = fill.getContext("2d", { willReadFrequently: true });
      for (const R of [90, 45, 22, 11, 5]) {
        fg.filter = `blur(${R}px)`;
        for (let n = 0; n < 4; n++) fg.drawImage(only, 0, 0);
      }
      const fd = fg.getImageData(0, 0, W, H).data,
        pd = pg.getImageData(0, 0, W, H),
        hs = px(blur(toC(hole), 2));
      for (let p = 0; p < W * H; p++) {
        const i = p * 4,
          a = hs[i] / 255;
        for (let q = 0; q < 3; q++)
          pd.data[i + q] = pd.data[i + q] * (1 - a) + fd[i + q] * a;
      }
      pg.putImageData(pd, 0, 0);
    }
    for (let p = 0; p < W * H; p++) if (hole[p]) sky[p] = 1;
    // depth: sky 0, wall .22, ground .3->.85, creatures
    const base = mk(),
      b = base.getContext("2d");
    const g = b.createLinearGradient(0, 600, 0, H);
    g.addColorStop(0, "rgb(56,56,56)");
    g.addColorStop(0.18, "rgb(90,90,90)");
    g.addColorStop(1, "rgb(235,235,235)");
    b.fillStyle = "rgb(56,56,56)";
    b.fillRect(0, 0, W, H);
    b.fillStyle = g;
    b.fillRect(0, 600, W, H - 600);
    const bd = b.getImageData(0, 0, W, H),
      lvl = (X, y) =>
        X < 430 && y < 620
          ? 150
          : X < 620
            ? 165 + (y - 600) * 0.2
            : X < 1110 && X > 740
              ? 175
              : X > 1400 && y < 640
                ? 170
                : 205;
    const grow = px(blur(toC(creat), 10));
    for (let p = 0; p < W * H; p++) {
      const X = p % W,
        y = (p / W) | 0,
        i = p * 4;
      if (sky[p]) bd.data[i] = 0;
      if (grow[i] > 40) bd.data[i] = Math.max(bd.data[i], lvl(X, y));
    }
    b.putImageData(bd, 0, 0);
    for (let q = 0; q < 1; q++);
    const dep = px(blur(base, 9));
    // cracks: darker than their surroundings, near the painted cracks and in the ground
    const lumC = mk(),
      lg = lumC.getContext("2d");
    lg.filter = "grayscale(1)";
    lg.drawImage(c, 0, 0);
    const lum = px(lumC),
      lb = px(blur(lumC, 7));
    const near = mk(),
      n = near.getContext("2d", { willReadFrequently: true });
    n.fillStyle = "#000";
    n.fillRect(0, 0, W, H);
    n.filter = "blur(5px)";
    n.strokeStyle = "#fff";
    n.lineWidth = 13;
    for (const l of [
      [
        [672, 372],
        [682, 400],
        [676, 440],
        [706, 480],
        [718, 520],
        [732, 585],
      ],
      [
        [676, 440],
        [640, 462],
        [610, 468],
      ],
      [
        [710, 480],
        [790, 505],
        [860, 520],
        [905, 545],
      ],
      [
        [580, 345],
        [540, 385],
        [470, 400],
        [400, 415],
      ],
      [
        [540, 385],
        [480, 430],
        [420, 520],
      ],
      [
        [985, 365],
        [940, 375],
        [920, 395],
        [930, 410],
      ],
    ]) {
      n.beginPath();
      l.forEach((q, i) => (i ? n.lineTo(...q) : n.moveTo(...q)));
      n.stroke();
    }
    const nr = px(near);
    const out = mk(),
      og = out.getContext("2d"),
      o = og.createImageData(W, H),
      ck = mk(),
      kg = ck.getContext("2d"),
      k = kg.createImageData(W, H);
    for (let p = 0; p < W * H; p++) {
      const i = p * 4,
        y = (p / W) | 0;
      o.data[i] = dep[i];
      o.data[i + 1] = creat[p] * 255;
      o.data[i + 2] = sky[p] * 255;
      o.data[i + 3] = 255;
      const dark = Math.max(0, (lb[i] - lum[i] - 1.5) / 5),
        wall = (Math.min(1, dark) * nr[i]) / 255;
      const gr =
        y > 745 && p % W < 1370
          ? Math.min(1, (y - 745) / 40) *
            Math.min(1, Math.max(0, (lb[i] - lum[i] - 7) / 22))
          : 0;
      k.data[i] =
        k.data[i + 1] =
        k.data[i + 2] =
          creat[p] ? 0 : 255 * Math.max(wall, gr);
      k.data[i + 3] = 255;
    }
    og.putImageData(o, 0, 0);
    kg.putImageData(k, 0, 0);
    const fin = mk(),
      f = fin.getContext("2d");
    f.filter = "blur(1.2px)";
    f.drawImage(out, 0, 0);
    // pack cracks + their glow into a second picture
    const near1 = px(blur(toC(creat), 22)),
      near2 = px(blur(toC(creat), 9));
    const cg = px(blur(ck, 10)),
      kk = px(ck),
      two = mk(),
      tg = two.getContext("2d"),
      t = tg.createImageData(W, H);
    for (let p = 0; p < W * H; p++) {
      const i = p * 4;
      const off = 1 - 0.92 * Math.min(1, (near2[i] / 255) * 3);
      t.data[i] = kk[i] * off;
      t.data[i + 1] = Math.min(255, cg[i] * 2.5) * off;
      t.data[i + 2] = near1[i];
      t.data[i + 3] = 255;
    }
    tg.putImageData(t, 0, 0);
    const f1 = px(blur(isl, 0.8)),
      f2 = px(blur(chk, 0.8)),
      f3 = px(blur(toC(hole), 1.5)),
      fc = mk(),
      fq = fc.getContext("2d"),
      fo = fq.createImageData(W, H);
    for (let p = 0; p < W * H; p++) {
      const i = p * 4;
      fo.data[i] = f1[i];
      fo.data[i + 1] = f2[i];
      fo.data[i + 2] = f3[i];
      fo.data[i + 3] = 255;
    }
    fq.putImageData(fo, 0, 0);
    return {
      info,
      float: fc.toDataURL("image/png"),
      plate: plate.toDataURL("image/png"),
      mask: fin.toDataURL("image/png"),
      crack: two.toDataURL("image/png"),
    };
  })();
