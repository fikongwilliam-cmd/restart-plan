/* 居家静音训练动作 · Canvas 循环演示 */
(function () {
  const W = 360;
  const H = 240;
  const FLOOR = 198;

  const BASE = {
    head: [170, 54], shoulder: [170, 80], elbow: [170, 102], hand: [174, 122],
    hip: [170, 118], knee: [170, 156], ankle: [170, 194], toe: [188, 196],
    elbow2: [158, 102], hand2: [154, 122], knee2: [160, 156], ankle2: [160, 194], toe2: [178, 196]
  };

  function P(overrides) {
    const out = {};
    Object.keys(BASE).forEach(function (key) {
      const v = overrides && overrides[key] ? overrides[key] : BASE[key];
      out[key] = [v[0], v[1]];
    });
    return out;
  }

  function lerp(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  function lerpPose(a, b, t) {
    const out = {};
    Object.keys(a).forEach(function (key) { out[key] = lerp(a[key], b[key], t); });
    return out;
  }

  function line(ctx, a, b, color, width) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function dot(ctx, p, r, fill, stroke, sw) {
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw || 1; ctx.stroke(); }
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawScene(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f7fbf8');
    bg.addColorStop(1, '#e5f0e8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(250, 200, 145, 0.17)';
    ctx.beginPath(); ctx.arc(312, 48, 76, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(110, 185, 155, 0.10)';
    ctx.beginPath(); ctx.arc(42, 208, 112, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = 'rgba(26, 62, 53, 0.055)';
    ctx.beginPath(); ctx.ellipse(180, FLOOR + 3, 128, 11, 0, 0, Math.PI * 2); ctx.fill();
    line(ctx, [0, FLOOR], [W, FLOOR], '#cfddd4', 2);
  }

  function drawMat(ctx, x, y, w) {
    roundRect(ctx, x, y, w, 14, 7);
    ctx.fillStyle = '#d8ebe1';
    ctx.fill();
    ctx.strokeStyle = '#b6d5c5';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawChair(ctx) {
    line(ctx, [132, 146], [128, FLOOR], '#b5855f', 6);
    line(ctx, [170, 146], [173, FLOOR], '#b5855f', 6);
    roundRect(ctx, 122, 140, 54, 10, 5);
    ctx.fillStyle = '#e7c8a7'; ctx.fill();
    ctx.strokeStyle = '#b5855f'; ctx.lineWidth = 2.5; ctx.stroke();
    line(ctx, [128, 144], [128, 96], '#b5855f', 7);
    line(ctx, [128, 102], [150, 102], '#d2aa83', 6);
  }

  function drawRearChair(ctx) {
    line(ctx, [110, 144], [104, FLOOR], '#b5855f', 6);
    line(ctx, [152, 144], [156, FLOOR], '#b5855f', 6);
    roundRect(ctx, 100, 136, 58, 10, 5);
    ctx.fillStyle = '#e7c8a7'; ctx.fill();
    ctx.strokeStyle = '#b5855f'; ctx.lineWidth = 2.5; ctx.stroke();
    line(ctx, [102, 140], [102, 88], '#b5855f', 7);
    line(ctx, [102, 96], [128, 96], '#d2aa83', 6);
  }

  function drawTable(ctx) {
    line(ctx, [244, 124], [240, FLOOR], '#b5855f', 7);
    line(ctx, [326, 124], [330, FLOOR], '#b5855f', 7);
    roundRect(ctx, 224, 116, 116, 10, 5);
    ctx.fillStyle = '#e7c8a7'; ctx.fill();
    ctx.strokeStyle = '#b5855f'; ctx.lineWidth = 2.5; ctx.stroke();
  }

  function drawWall(ctx) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(314, 0, W - 314, H);
    line(ctx, [314, 8], [314, FLOOR], '#c6d9ce', 4);
    line(ctx, [0, FLOOR], [W, FLOOR], '#cfddd4', 2);
    line(ctx, [314, FLOOR - 6], [W, FLOOR - 6], '#c6d9ce', 3);
  }

  function drawBag(ctx, x, y, scale) {
    const s = scale || 1;
    const w = 30 * s;
    const h = 32 * s;
    ctx.beginPath();
    ctx.arc(x, y - h / 2, 9 * s, Math.PI, 0);
    ctx.strokeStyle = '#8d6127';
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    ctx.stroke();
    roundRect(ctx, x - w / 2, y - h / 2, w, h, 6 * s);
    ctx.fillStyle = '#dba846';
    ctx.fill();
    ctx.strokeStyle = '#8d6127';
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();
    line(ctx, [x - w / 2 + 6 * s, y + 3 * s], [x + w / 2 - 6 * s, y + 3 * s], 'rgba(141, 97, 39, 0.35)', 2);
  }

  function drawJug(ctx, x, bottomY, scale) {
    const s = scale || 1;
    const w = 22 * s;
    const h = 27 * s;
    const topY = bottomY - h;
    roundRect(ctx, x - w / 2, topY, w, h, 5 * s);
    ctx.fillStyle = '#c7e8f2'; ctx.fill();
    ctx.strokeStyle = '#4f96ab'; ctx.lineWidth = 2.5 * s; ctx.stroke();
    line(ctx, [x - w / 2 + 3 * s, topY + h * 0.55], [x + w / 2 - 3 * s, topY + h * 0.55], 'rgba(79, 150, 171, 0.40)', 2);
    roundRect(ctx, x - 5 * s, topY - 6 * s, 10 * s, 7 * s, 2 * s);
    ctx.fillStyle = '#d9f1f7'; ctx.fill();
    ctx.strokeStyle = '#4f96ab'; ctx.lineWidth = 2 * s; ctx.stroke();
    roundRect(ctx, x - 6 * s, topY - 9 * s, 12 * s, 4 * s, 2 * s);
    ctx.fillStyle = '#3e8da3'; ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w / 2 - 1 * s, topY + 11 * s, 7 * s, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = '#4f96ab'; ctx.lineWidth = 3 * s; ctx.stroke();
  }

  function drawBall(ctx, x, y, r) {
    dot(ctx, [x, y], r || 8, '#f1a07b', '#c86f4b', 2.2);
    ctx.beginPath();
    ctx.arc(x, y, (r || 8) * 0.55, Math.PI * 0.1, Math.PI * 0.9);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  function drawFootArrow(ctx) {
    // subtle double arrow used by side shuffle
    line(ctx, [168, 219], [234, 219], 'rgba(31, 111, 92, 0.42)', 4);
    line(ctx, [180, 211], [168, 219], 'rgba(31, 111, 92, 0.42)', 4);
    line(ctx, [180, 227], [168, 219], 'rgba(31, 111, 92, 0.42)', 4);
    line(ctx, [222, 211], [234, 219], 'rgba(31, 111, 92, 0.42)', 4);
    line(ctx, [222, 227], [234, 219], 'rgba(31, 111, 92, 0.42)', 4);
  }

  function drawFigure(ctx, pose) {
    const backLimb = 'rgba(24, 70, 59, 0.42)';
    const backShoe = 'rgba(222, 123, 67, 0.56)';
    const limb = '#173e35';
    const shoe = '#de7b43';
    const skin = '#f2c7a5';

    // 后侧手脚
    line(ctx, pose.hip, pose.knee2, backLimb, 10);
    line(ctx, pose.knee2, pose.ankle2, backLimb, 9);
    line(ctx, pose.ankle2, pose.toe2, backShoe, 9);
    line(ctx, pose.shoulder, pose.elbow2, backLimb, 8);
    line(ctx, pose.elbow2, pose.hand2, backLimb, 8);
    dot(ctx, pose.hand2, 4.3, 'rgba(242, 199, 165, 0.72)', null, 0);

    // 躯干
    line(ctx, pose.hip, pose.shoulder, '#246f5d', 17);

    // 前侧腿
    line(ctx, pose.hip, pose.knee, limb, 10);
    line(ctx, pose.knee, pose.ankle, limb, 9);
    line(ctx, pose.ankle, pose.toe, shoe, 9);

    // 前侧手臂
    line(ctx, pose.shoulder, pose.elbow, limb, 8);
    line(ctx, pose.elbow, pose.hand, limb, 8);
    dot(ctx, pose.hand, 4.8, skin, limb, 2.4);

    // 头
    dot(ctx, pose.head, 14, skin, limb, 3.5);
    ctx.beginPath();
    ctx.arc(pose.head[0], pose.head[1], 13, Math.PI * 1.04, Math.PI * 1.96);
    ctx.strokeStyle = limb;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
    dot(ctx, [pose.head[0] + 5, pose.head[1] - 1], 1.8, limb, null, 0);
  }

  const standing = P();

  const demos = {
    'backpack-squat': {
      duration: 3000,
      frames: [
        P({
          hip: [182, 118], shoulder: [182, 80], head: [182, 54],
          elbow: [198, 102], hand: [208, 88], elbow2: [174, 102], hand2: [194, 90],
          knee: [182, 156], ankle: [182, 194], toe: [200, 196],
          knee2: [172, 156], ankle2: [172, 194], toe2: [190, 196]
        }),
        P({
          hip: [160, 144], shoulder: [168, 96], head: [172, 70],
          elbow: [184, 116], hand: [194, 104], elbow2: [158, 116], hand2: [184, 106],
          knee: [205, 146], ankle: [182, 194], toe: [200, 196],
          knee2: [170, 150], ankle2: [160, 194], toe2: [178, 196]
        })
      ],
      back: function (ctx) { drawChair(ctx); },
      front: function (ctx, pose) { drawBag(ctx, pose.shoulder[0] + 20, pose.shoulder[1] + 24, 0.92); }
    },

    'incline-pushup': {
      duration: 2600,
      frames: [
        P({
          head: [202, 78], shoulder: [188, 88], elbow: [216, 104], hand: [236, 120],
          elbow2: [208, 112], hand2: [242, 120],
          hip: [142, 128], knee: [104, 158], ankle: [72, 186], toe: [58, 194],
          knee2: [110, 160], ankle2: [76, 188], toe2: [62, 196]
        }),
        P({
          head: [198, 92], shoulder: [184, 102], elbow: [214, 118], hand: [236, 120],
          elbow2: [206, 122], hand2: [242, 120],
          hip: [138, 136], knee: [100, 164], ankle: [70, 190], toe: [56, 196],
          knee2: [106, 166], ankle2: [74, 192], toe2: [60, 198]
        })
      ],
      back: function (ctx) { drawTable(ctx); }
    },

    'backpack-row': {
      duration: 2400,
      frames: [
        P({
          hip: [150, 128], shoulder: [190, 92], head: [208, 82],
          elbow: [194, 116], hand: [198, 150], elbow2: [176, 116], hand2: [170, 142],
          knee: [166, 154], ankle: [170, 194], toe: [188, 196],
          knee2: [148, 154], ankle2: [146, 194], toe2: [164, 196]
        }),
        P({
          hip: [150, 128], shoulder: [190, 92], head: [208, 82],
          elbow: [186, 102], hand: [174, 118], elbow2: [172, 108], hand2: [160, 132],
          knee: [166, 154], ankle: [170, 194], toe: [188, 196],
          knee2: [148, 154], ankle2: [146, 194], toe2: [164, 196]
        })
      ],
      front: function (ctx, pose) { drawBag(ctx, pose.hand[0], pose.hand[1] + 20, 0.88); }
    },

    'glute-bridge': {
      duration: 2800,
      frames: [
        P({
          head: [82, 174], shoulder: [108, 180], elbow: [122, 184], hand: [144, 186],
          elbow2: [112, 188], hand2: [132, 190], hip: [160, 186],
          knee: [194, 142], ankle: [228, 192], toe: [246, 196],
          knee2: [148, 150], ankle2: [140, 118], toe2: [136, 102]
        }),
        P({
          head: [82, 168], shoulder: [108, 176], elbow: [122, 184], hand: [144, 186],
          elbow2: [112, 188], hand2: [132, 190], hip: [160, 160],
          knee: [190, 140], ankle: [228, 192], toe: [246, 196],
          knee2: [148, 124], ankle2: [142, 92], toe2: [138, 76]
        })
      ],
      back: function (ctx) { drawMat(ctx, 44, 194, 274); }
    },

    plank: {
      duration: 3000,
      frames: [
        P({
          head: [250, 138], shoulder: [230, 148], elbow: [228, 190], hand: [264, 194],
          elbow2: [218, 190], hand2: [248, 194],
          hip: [160, 168], knee: [120, 180], ankle: [86, 192], toe: [72, 196],
          knee2: [126, 184], ankle2: [92, 194], toe2: [78, 198]
        }),
        P({
          head: [250, 136], shoulder: [230, 146], elbow: [228, 190], hand: [264, 194],
          elbow2: [218, 190], hand2: [248, 194],
          hip: [160, 166], knee: [120, 179], ankle: [86, 192], toe: [72, 196],
          knee2: [126, 183], ankle2: [92, 194], toe2: [78, 198]
        })
      ],
      back: function (ctx) { drawMat(ctx, 44, 194, 274); }
    },

    'calf-raise': {
      duration: 2200,
      frames: [
        P({
          head: [244, 54], shoulder: [244, 80], elbow: [266, 96], hand: [290, 86],
          elbow2: [256, 98], hand2: [282, 92], hip: [244, 118],
          knee: [244, 156], ankle: [244, 194], toe: [262, 196],
          knee2: [236, 156], ankle2: [236, 194], toe2: [254, 196]
        }),
        P({
          head: [244, 45], shoulder: [244, 71], elbow: [266, 87], hand: [290, 78],
          elbow2: [256, 89], hand2: [282, 83], hip: [244, 109],
          knee: [244, 147], ankle: [244, 184], toe: [262, 196],
          knee2: [236, 147], ankle2: [236, 184], toe2: [254, 196]
        })
      ],
      back: function (ctx) { drawWall(ctx); }
    },

    'reverse-lunge': {
      duration: 2800,
      frames: [
        standing,
        P({
          head: [154, 68], shoulder: [156, 92], elbow: [170, 112], hand: [186, 124],
          elbow2: [142, 112], hand2: [132, 124], hip: [152, 130],
          knee: [192, 144], ankle: [194, 194], toe: [212, 196],
          knee2: [118, 166], ankle2: [84, 184], toe2: [68, 196]
        })
      ]
    },

    'bulgarian-split-squat': {
      duration: 2800,
      frames: [
        P({
          head: [168, 54], shoulder: [168, 80], hip: [168, 118],
          elbow: [182, 102], hand: [194, 118], elbow2: [156, 102], hand2: [146, 118],
          knee: [202, 150], ankle: [204, 194], toe: [222, 196],
          knee2: [126, 146], ankle2: [122, 138], toe2: [140, 134]
        }),
        P({
          head: [166, 82], shoulder: [166, 106], hip: [164, 140],
          elbow: [180, 128], hand: [196, 138], elbow2: [154, 128], hand2: [144, 140],
          knee: [204, 154], ankle: [204, 194], toe: [222, 196],
          knee2: [124, 170], ankle2: [122, 138], toe2: [140, 134]
        })
      ],
      back: function (ctx) { drawRearChair(ctx); }
    },

    'water-jug-press': {
      duration: 2300,
      frames: [
        P({
          head: [178, 54], shoulder: [178, 80], hip: [178, 118],
          elbow: [198, 102], hand: [200, 86], elbow2: [160, 102], hand2: [158, 86],
          knee: [178, 156], ankle: [178, 194], toe: [196, 196],
          knee2: [168, 156], ankle2: [168, 194], toe2: [186, 196]
        }),
        P({
          head: [178, 54], shoulder: [178, 80], hip: [178, 118],
          elbow: [190, 64], hand: [186, 36], elbow2: [166, 64], hand2: [170, 36],
          knee: [178, 156], ankle: [178, 194], toe: [196, 196],
          knee2: [168, 156], ankle2: [168, 194], toe2: [186, 196]
        })
      ],
      front: function (ctx, pose) {
        drawJug(ctx, pose.hand[0], pose.hand[1], 0.86);
        drawJug(ctx, pose.hand2[0], pose.hand2[1], 0.86);
      }
    },

    'double-arm-row': {
      duration: 2400,
      frames: [
        P({
          hip: [150, 128], shoulder: [190, 92], head: [208, 82],
          elbow: [194, 116], hand: [198, 150], elbow2: [176, 116], hand2: [178, 148],
          knee: [166, 154], ankle: [170, 194], toe: [188, 196],
          knee2: [148, 154], ankle2: [146, 194], toe2: [164, 196]
        }),
        P({
          hip: [150, 128], shoulder: [190, 92], head: [208, 82],
          elbow: [186, 102], hand: [176, 118], elbow2: [168, 104], hand2: [160, 120],
          knee: [166, 154], ankle: [170, 194], toe: [188, 196],
          knee2: [148, 154], ankle2: [146, 194], toe2: [164, 196]
        })
      ],
      front: function (ctx, pose) {
        drawBag(ctx, (pose.hand[0] + pose.hand2[0]) / 2, (pose.hand[1] + pose.hand2[1]) / 2 + 20, 0.9);
      }
    },

    'single-leg-rdl': {
      duration: 3000,
      frames: [
        P({
          head: [176, 54], shoulder: [176, 80], hip: [176, 118],
          elbow: [176, 102], hand: [180, 122], elbow2: [164, 102], hand2: [160, 122],
          knee: [176, 156], ankle: [176, 194], toe: [194, 196],
          knee2: [164, 154], ankle2: [150, 176], toe2: [136, 186]
        }),
        P({
          head: [216, 98], shoulder: [198, 108], hip: [156, 128],
          elbow: [200, 128], hand: [202, 156], elbow2: [190, 128], hand2: [188, 154],
          knee: [164, 152], ankle: [168, 194], toe: [186, 196],
          knee2: [120, 122], ankle2: [86, 114], toe2: [70, 108]
        })
      ],
      front: function (ctx, pose) { drawBag(ctx, pose.hand[0], pose.hand[1] + 20, 0.84); }
    },

    'side-plank': {
      duration: 2600,
      frames: [
        P({
          head: [90, 134], shoulder: [112, 144], elbow: [114, 188], hand: [154, 192],
          elbow2: [132, 128], hand2: [154, 150], hip: [170, 166],
          knee: [222, 184], ankle: [250, 192], toe: [266, 196],
          knee2: [224, 188], ankle2: [252, 196], toe2: [268, 199]
        }),
        P({
          head: [90, 131], shoulder: [112, 141], elbow: [114, 188], hand: [154, 192],
          elbow2: [132, 125], hand2: [154, 147], hip: [170, 163],
          knee: [222, 182], ankle: [250, 192], toe: [266, 196],
          knee2: [224, 186], ankle2: [252, 196], toe2: [268, 199]
        })
      ],
      back: function (ctx) { drawMat(ctx, 44, 194, 274); }
    },

    'farmer-carry': {
      duration: 1700,
      frames: [
        P({
          head: [170, 54], shoulder: [170, 80], hip: [170, 118],
          elbow: [184, 104], hand: [190, 132], elbow2: [158, 104], hand2: [154, 132],
          knee: [194, 152], ankle: [212, 188], toe: [228, 194],
          knee2: [146, 158], ankle2: [126, 190], toe2: [110, 196]
        }),
        P({
          head: [170, 54], shoulder: [170, 80], hip: [170, 118],
          elbow: [184, 104], hand: [190, 132], elbow2: [158, 104], hand2: [154, 132],
          knee: [190, 158], ankle: [196, 190], toe: [214, 196],
          knee2: [150, 152], ankle2: [136, 188], toe2: [120, 194]
        })
      ],
      front: function (ctx, pose) {
        drawBag(ctx, pose.hand[0], pose.hand[1] + 20, 0.88);
        drawBag(ctx, pose.hand2[0], pose.hand2[1] + 20, 0.88);
      }
    },

    'single-leg-catch': {
      duration: 1800,
      frames: [
        P({
          head: [168, 54], shoulder: [168, 80], hip: [168, 118],
          elbow: [186, 96], hand: [198, 86], elbow2: [150, 98], hand2: [140, 108],
          knee: [168, 156], ankle: [168, 194], toe: [186, 196],
          knee2: [192, 128], ankle2: [178, 150], toe2: [192, 156]
        }),
        P({
          head: [168, 52], shoulder: [168, 78], hip: [168, 118],
          elbow: [182, 64], hand: [188, 38], elbow2: [150, 88], hand2: [140, 84],
          knee: [168, 156], ankle: [168, 194], toe: [186, 196],
          knee2: [192, 128], ankle2: [178, 150], toe2: [192, 156]
        })
      ],
      front: function (ctx, pose) { drawBall(ctx, pose.hand[0], pose.hand[1] - 14, 8); }
    },

    'wall-catch': {
      duration: 1450,
      frames: [
        P({
          head: [148, 54], shoulder: [148, 80], hip: [148, 118],
          elbow: [176, 96], hand: [204, 92], elbow2: [136, 102], hand2: [126, 120],
          knee: [148, 156], ankle: [148, 194], toe: [166, 196],
          knee2: [138, 156], ankle2: [138, 194], toe2: [156, 196]
        }),
        P({
          head: [148, 54], shoulder: [148, 80], hip: [148, 118],
          elbow: [176, 94], hand: [206, 88], elbow2: [136, 102], hand2: [126, 120],
          knee: [148, 156], ankle: [148, 194], toe: [166, 196],
          knee2: [138, 156], ankle2: [138, 194], toe2: [156, 196]
        })
      ],
      back: function (ctx) { drawWall(ctx); },
      front: function (ctx, pose, time, u) {
        const p = u < 0.5 ? u * 2 : (u - 0.5) * 2;
        const x = u < 0.5 ? 206 + 98 * p : 304 - 98 * p;
        const y = 96 - 24 * Math.sin(Math.PI * p);
        drawBall(ctx, x, y, 8);
        if (u > 0.46 && u < 0.54) {
          ctx.strokeStyle = 'rgba(31, 111, 92, 0.25)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(314, 96, 12, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
        }
      }
    },

    'side-shuffle': {
      duration: 1150,
      frames: [
        P({
          head: [150, 68], shoulder: [150, 94], hip: [150, 132],
          elbow: [168, 112], hand: [184, 112], elbow2: [134, 112], hand2: [120, 112],
          knee: [176, 156], ankle: [184, 194], toe: [200, 196],
          knee2: [126, 156], ankle2: [118, 194], toe2: [102, 196]
        }),
        P({
          head: [190, 68], shoulder: [190, 94], hip: [190, 132],
          elbow: [208, 112], hand: [224, 112], elbow2: [174, 112], hand2: [160, 112],
          knee: [216, 156], ankle: [224, 194], toe: [240, 196],
          knee2: [166, 156], ankle2: [158, 194], toe2: [142, 196]
        })
      ],
      back: function (ctx) {
        roundRect(ctx, 110, 194, 18, 5, 2); ctx.fillStyle = 'rgba(222, 123, 67, 0.55)'; ctx.fill();
        roundRect(ctx, 244, 194, 18, 5, 2); ctx.fillStyle = 'rgba(222, 123, 67, 0.55)'; ctx.fill();
        drawFootArrow(ctx);
      }
    },

    'single-leg-side-tap': {
      duration: 1650,
      frames: [
        P({
          head: [168, 54], shoulder: [168, 80], hip: [168, 118],
          elbow: [186, 96], hand: [198, 86], elbow2: [150, 98], hand2: [140, 108],
          knee: [168, 156], ankle: [168, 194], toe: [186, 196],
          knee2: [196, 152], ankle2: [194, 188], toe2: [208, 194]
        }),
        P({
          head: [168, 54], shoulder: [168, 80], hip: [168, 118],
          elbow: [186, 96], hand: [198, 86], elbow2: [150, 98], hand2: [140, 108],
          knee: [168, 156], ankle: [168, 194], toe: [186, 196],
          knee2: [214, 152], ankle2: [222, 190], toe2: [238, 196]
        })
      ],
      front: function (ctx) {
        roundRect(ctx, 196, 202, 48, 5, 2); ctx.fillStyle = 'rgba(222, 123, 67, 0.22)'; ctx.fill();
      }
    },

    'wall-sit': {
      duration: 2200,
      frames: [
        P({
          head: [304, 58], shoulder: [304, 84], hip: [304, 118],
          elbow: [288, 100], hand: [282, 122], elbow2: [318, 100], hand2: [320, 122],
          knee: [270, 154], ankle: [262, 192], toe: [246, 196],
          knee2: [282, 150], ankle2: [274, 192], toe2: [258, 196]
        }),
        P({
          head: [304, 60], shoulder: [304, 86], hip: [304, 138],
          elbow: [288, 106], hand: [282, 128], elbow2: [318, 106], hand2: [320, 128],
          knee: [266, 150], ankle: [262, 192], toe: [246, 196],
          knee2: [280, 148], ankle2: [274, 192], toe2: [258, 196]
        })
      ],
      back: function (ctx) { drawWall(ctx); }
    },

    'brisk-walk': {
      duration: 1350,
      frames: [
        P({
          head: [170, 54], shoulder: [170, 80], hip: [170, 118],
          elbow: [178, 102], hand: [188, 98], elbow2: [160, 102], hand2: [148, 118],
          knee: [190, 154], ankle: [208, 190], toe: [224, 196],
          knee2: [150, 158], ankle2: [132, 192], toe2: [116, 196]
        }),
        P({
          head: [170, 54], shoulder: [170, 80], hip: [170, 118],
          elbow: [160, 102], hand: [150, 118], elbow2: [180, 102], hand2: [188, 98],
          knee: [188, 158], ankle: [194, 192], toe: [210, 196],
          knee2: [152, 154], ankle2: [140, 190], toe2: [124, 196]
        })
      ]
    }
  };

  function draw(ctx, id, timeSec) {
    const demo = demos[id];
    if (!demo) return;
    const u = (timeSec / (demo.duration / 1000 || 2)) % 1;
    const p = u < 0.5 ? u * 2 : (1 - u) * 2;
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * p);
    const pose = demo.frames.length > 1 ? lerpPose(demo.frames[0], demo.frames[1], eased) : demo.frames[0];

    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawScene(ctx);
    if (demo.back) demo.back(ctx, pose, timeSec, u);
    drawFigure(ctx, pose);
    if (demo.front) demo.front(ctx, pose, timeSec, u);
    ctx.restore();
  }

  window.HEALTH_DEMOS = demos;
  window.drawHealthDemo = draw;
})();
