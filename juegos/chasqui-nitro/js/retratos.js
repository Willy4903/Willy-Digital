/* =====================================================================
 * retratos.js · EN DESUSO: versión anterior de los retratos, en estilo de cómic.
 * index.html no lo carga; los retratos vigentes están en img/. Se puede eliminar.
 * ---------------------------------------------------------------------
 * Cada pieza es un trazo SVG con tinta gruesa. La luz viene de arriba a la
 * izquierda: `s` es la zona en sombra y `l` la zona iluminada; ambas se
 * recortan dentro de la pieza, así que pueden dibujarse sin precisión.
 * ===================================================================== */
'use strict';
(function (CN) {
  const T = '#150a1c';
  /** o: { s: sombra, l: luz, w: grosor de tinta (0 = sin borde), b: tono de sombra } */
  const pz = (g, color, d, o) => {
    o = o || {};
    const p = new Path2D(d);
    g.fillStyle = color; g.fill(p);
    if (o.s || o.l) {
      g.save(); g.clip(p);
      if (o.s) { g.fillStyle = CN.tono(color, o.b || 0.58); g.fill(new Path2D(o.s)); }
      if (o.l) { g.fillStyle = CN.tono(color, 1.35); g.fill(new Path2D(o.l)); }
      g.restore();
    }
    if (o.w !== 0) { g.strokeStyle = T; g.lineWidth = o.w || 4; g.lineJoin = 'round'; g.stroke(p); }
  };
  const ln = (g, d, w, c) => { g.strokeStyle = c || T; g.lineWidth = w || 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
  const ci = (g, c, x, y, r, w) => pz(g, c, `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`, { w: w === undefined ? 3 : w });
  const brillo = (g, x, y, r, c) => { const h = g.createRadialGradient(x, y, 1, x, y, r); h.addColorStop(0, c); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const FAJA = ['#ffc12e', '#f0386b', '#12b0a4'];

  const RET = {
    /* Zorra andina: hocico afilado, oreja mellada, trenza con anillos y casaca de vuelo. */
    killa(g) {
      pz(g, '#8f3d14', 'M160 74 Q214 92 206 150 Q202 186 220 214 L196 224 Q172 190 176 150Z', { s: 'M190 80 L230 80 L230 230 L196 230 Q186 170 190 80Z' });
      for (const y of [138, 176]) pz(g, '#ffc12e', `M172 ${y} L208 ${y - 4} L209 ${y + 7} L173 ${y + 11}Z`, { w: 3 });
      pz(g, '#b34d17', 'M94 76 L82 12 L128 56Z', { s: 'M100 30 L128 56 L100 80Z' });
      pz(g, '#33285f', 'M10 240 L28 200 Q54 180 88 176 L162 172 Q202 180 220 206 L232 240Z', { s: 'M150 170 L240 180 L240 240 L170 240Z', l: 'M28 200 Q54 180 88 176 L88 184 Q52 190 34 212Z' });
      pz(g, '#fff1d6', 'M88 162 L160 160 L152 204 L122 226 L96 204Z', { s: 'M124 160 L160 160 L152 204 L122 226Z', b: 0.72, w: 3 });
      pz(g, '#ef7422', 'M94 64 Q128 42 164 60 Q192 82 187 118 Q182 150 150 170 Q126 184 102 172 L60 142 Q44 132 50 119 L82 102 Q82 78 94 64Z', { s: 'M168 56 Q160 110 176 150 L150 190 L220 170 L220 40Z', l: 'M94 66 Q112 52 136 52 Q112 64 98 92Z' });
      pz(g, '#fff1d6', 'M50 119 L88 113 Q108 120 114 136 Q142 128 178 138 L160 158 L172 160 L146 172 L150 180 Q124 186 102 172 L60 142 Q44 132 50 119Z', { s: 'M66 146 Q96 154 120 140 L190 128 L190 200 L90 190Z', b: 0.76, w: 3 });
      pz(g, '#ef7422', 'M134 60 L176 0 L183 26 L174 32 L187 42 L186 92Z', { s: 'M170 10 L196 10 L196 100 L172 84Z' });
      pz(g, '#4a1a1c', 'M148 60 L170 22 L172 44 L174 74Z', { w: 0 });
      pz(g, '#ffd23f', 'M110 109 L142 90 L148 104 Q132 114 110 109Z', { w: 4 }); pz(g, T, 'M129 97 L135 94 L134 109 L129 110Z', { w: 0 });
      pz(g, '#ffd23f', 'M78 106 L92 95 L95 107 Q87 111 78 106Z', { w: 3.5 }); pz(g, T, 'M86 100 L90 97 L90 108 L86 109Z', { w: 0 });
      ln(g, 'M104 104 L146 78', 7); ln(g, 'M76 101 L96 88', 6);
      pz(g, T, 'M44 118 Q50 108 64 112 L62 124 Q50 128 44 118Z', { w: 0 }); ln(g, 'M50 115 L56 113', 2, '#8a7a90');
      ln(g, 'M60 141 Q86 154 108 147 L124 134', 4); pz(g, '#ffffff', 'M88 149 L98 149 L92 161Z', { w: 2.5 });
      ln(g, 'M154 118 L172 126 M152 126 L166 134', 3, '#7a2c10');
      FAJA.forEach((c, i) => { pz(g, c, `M${30 + i * 13} ${212 - i * 7} L${42 + i * 13} ${205 - i * 7} L${70 + i * 11} 240 L${58 + i * 11} 240Z`, { w: 2.5 }); });
      pz(g, '#4a3b88', 'M84 180 L62 168 L72 206 L118 236 L100 204Z', { l: 'M62 168 L72 174 L80 206 L70 204Z' }); pz(g, '#33285f', 'M160 172 L186 162 L184 204 L122 238 L150 202Z', { s: 'M172 160 L190 160 L190 210 L130 240Z' });
    },
    /* Oso de anteojos: hombros enormes, ceño bajo y poncho tejido con soga cruzada. */
    rumi(g) {
      pz(g, '#a3262f', 'M0 240 L4 178 Q18 134 66 122 L178 122 Q224 134 236 178 L240 240Z', { s: 'M150 120 L240 120 L240 240 L176 240Z', l: 'M4 180 Q18 134 66 122 L70 130 Q28 144 16 190Z' });
      for (const [y, c] of [[176, '#ffc12e'], [192, '#241433'], [206, '#fff1d6'], [218, '#1d7a4c']]) pz(g, c, `M3 ${y} Q120 ${y + 34} 237 ${y} L238 ${y + 10} Q120 ${y + 44} 2 ${y + 10}Z`, { w: 2, s: 'M160 150 L240 150 L240 240 L176 240Z' });
      for (let i = 0; i < 7; i++) pz(g, '#f0386b', `M${26 + i * 31} ${207 + Math.sin((i + 0.5) / 7 * 3.14) * 16} l8 5 l-8 5 l-8 -5Z`, { w: 0 });
      ci(g, '#35231d', 66, 42, 18, 4); ci(g, '#35231d', 172, 40, 18, 4); pz(g, '#6e4c3d', 'M58 44 Q66 32 74 44 L70 54 L60 54Z', { w: 0 });
      pz(g, '#4a3128', 'M60 60 Q86 26 124 28 Q166 28 184 62 Q198 96 190 128 L200 142 L184 146 L186 160 L168 160 Q146 184 118 182 Q84 182 68 160 L52 162 L56 144 L42 140 L54 122 Q46 88 60 60Z', { s: 'M158 26 Q152 90 164 130 L140 190 L216 180 L216 30Z', l: 'M62 62 Q86 32 120 32 Q88 46 72 80Z' });
      pz(g, '#e8cf9c', 'M112 70 Q94 58 74 74 Q58 98 74 122 L92 128 L84 108 Q82 90 112 94Z', { w: 0 }); pz(g, '#c9ab74', 'M136 70 Q156 58 176 74 Q190 98 176 122 L158 128 L166 108 Q168 90 136 94Z', { w: 0 });
      pz(g, '#ecd8ae', 'M88 128 Q90 108 122 108 Q158 108 160 130 Q162 164 124 168 Q88 166 88 128Z', { s: 'M134 104 L170 104 L170 172 L108 172 Q140 154 134 104Z', b: 0.74 });
      pz(g, '#fffaf0', 'M84 98 L112 100 L108 108 Q92 110 84 98Z', { w: 3 }); pz(g, '#fffaf0', 'M166 98 L138 100 L142 108 Q158 110 166 98Z', { w: 3 }); ci(g, '#8a3d12', 101, 103, 4.5, 0); ci(g, '#8a3d12', 147, 103, 4.5, 0);
      pz(g, '#2a1a16', 'M70 84 L118 96 L118 104 L74 97Z', { w: 0 }); pz(g, '#2a1a16', 'M178 84 L132 96 L132 104 L174 97Z', { w: 0 });
      pz(g, T, 'M106 114 Q124 106 143 114 Q140 128 125 130 Q110 128 106 114Z', { w: 0 }); ln(g, 'M114 114 L124 112', 2.5, '#7d6a78');
      ln(g, 'M125 130 L125 142 M98 148 Q112 138 125 142 Q140 138 152 150', 4.5); pz(g, '#fff', 'M104 146 L113 142 L109 131Z', { w: 2.5 }); pz(g, '#fff', 'M146 147 L137 142 L141 131Z', { w: 2.5 });
      ln(g, 'M150 62 L166 84 M152 74 L164 66', 3, '#8f6a58');
      ln(g, 'M48 140 L168 238', 15); ln(g, 'M48 140 L168 238', 9, '#cfa35a'); for (let i = 1; i < 10; i++) ln(g, `M${46 + i * 12} ${145 + i * 9.8} l9 -2`, 2.5, '#7d5a26');
    },
    /* Colibrí: perfil aerodinámico, cresta en punta, gola tornasolada y arnés de vuelo. */
    wayra(g) {
      pz(g, '#0b6278', 'M118 240 Q60 200 8 206 L30 186 L4 176 L36 162 L18 144 Q74 146 112 182Z', { s: 'M10 200 Q70 190 118 240 L0 240Z', l: 'M18 144 Q70 148 104 178 L92 178 Q60 156 30 152Z' });
      pz(g, '#0f8fa8', 'M52 240 Q58 184 98 164 L156 164 Q190 184 196 240Z', { s: 'M146 160 L210 160 L210 240 L156 240Z' });
      for (const [d, c] of [['M92 70 L14 18 L88 46Z', '#ff4f9a'], ['M88 82 L2 58 L84 60Z', '#7a3fd0'], ['M88 98 L10 100 L84 76Z', '#17b8c9']]) pz(g, c, d, { w: 4 });
      pz(g, '#128a63', 'M82 84 Q88 40 132 36 Q170 38 182 74 L190 92 Q180 118 164 128 Q168 156 150 176 L96 176 Q80 134 82 84Z', { s: 'M86 110 Q120 130 176 116 L176 190 L80 190Z', l: 'M94 74 Q104 44 134 42 Q160 44 172 62 Q134 52 94 74Z' });
      pz(g, '#ff3f8f', 'M100 122 Q134 134 168 118 L172 146 L158 186 L128 206 L98 180Z', { s: 'M144 110 L180 110 L180 210 L128 210Z' });
      for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) ln(g, `M${106 + i * 15 + (r % 2) * 7} ${138 + r * 11} q5 7 10 0`, 2.5, r % 2 ? '#ffb3d1' : '#8c1550');
      pz(g, '#2b2233', 'M176 76 L240 98 L240 103 L172 104 Q180 90 176 76Z', { l: 'M176 76 L240 98 L236 99 L178 84Z', w: 3 }); ln(g, 'M174 92 L238 101', 2);
      pz(g, '#0a3d38', 'M112 82 Q140 56 178 78 L186 92 Q150 104 124 98Z', { w: 0 });
      pz(g, '#ffd23f', 'M132 86 L166 74 Q170 88 158 95 Q142 96 132 86Z', { w: 4 }); pz(g, T, 'M152 78 L161 76 L160 93 L153 94Z', { w: 0 }); ln(g, 'M122 84 L170 68', 7);
      pz(g, '#fff', 'M106 104 Q92 98 86 86 L92 112Z', { w: 0 });
      pz(g, '#3b3048', 'M66 200 L104 168 L114 178 L84 240 L62 240Z', { l: 'M66 200 L104 168 L108 172 L72 206Z' }); pz(g, '#3b3048', 'M184 200 L156 172 L146 182 L166 240 L190 240Z', {});
      pz(g, '#ffc12e', 'M104 214 L150 210 L154 230 L106 234Z', { s: 'M130 200 L160 200 L160 240 L134 240Z' }); ci(g, '#4de3ff', 128, 222, 7);
    },
    /* Carcelero mecánico: yelmo en forma de rastrillo, hombreras con remaches y cadenas. */
    grillete(g) {
      pz(g, '#3c4652', 'M44 240 L58 170 L186 170 L198 240Z', { s: 'M130 160 L210 160 L210 240 L140 240Z' });
      pz(g, '#7d8a97', 'M0 240 L0 166 Q16 124 62 132 L84 172 L70 240Z', { s: 'M0 214 L80 196 L80 240 L0 240Z', l: 'M2 164 Q18 130 60 136 L62 146 Q26 144 12 176Z' }); pz(g, '#7d8a97', 'M240 240 L240 166 Q224 124 180 132 L158 172 L172 240Z', { s: 'M196 120 L240 120 L240 240 L178 240Z' });
      for (const [x, y] of [[20, 172], [42, 152], [66, 156], [200, 150], [222, 170], [178, 156]]) ci(g, '#c5d0da', x, y, 4.5, 2.5);
      for (const x of [16, 40]) pz(g, '#ffc12e', `M${x} 236 L${x + 14} 206 L${x + 26} 203 L${x + 12} 234Z`, { w: 2.5 });
      pz(g, '#95a3b0', 'M62 74 L84 34 L122 18 L160 34 L182 74 L186 142 L160 186 L122 204 L84 186 L58 142Z', { s: 'M126 10 L196 10 L196 200 L126 210 L134 120Z', l: 'M66 76 L87 38 L120 23 L118 32 L92 46 L74 80Z' });
      pz(g, '#1b1222', 'M72 88 L116 100 L128 100 L172 88 L170 122 L128 128 L116 128 L74 122Z', {});
      brillo(g, 96, 109, 34, 'rgba(255,40,60,.95)'); pz(g, '#ff3b4e', 'M78 101 L110 109 L108 118 L82 114Z', { w: 0 }); pz(g, '#ffd6da', 'M88 106 L104 110 L102 114 L90 112Z', { w: 0 });
      ln(g, 'M138 112 L162 104 M140 104 L160 114', 4, '#6d2330');
      pz(g, '#1b1222', 'M80 140 L164 140 L154 178 L122 194 L90 178Z', {}); for (let i = 0; i < 5; i++) pz(g, i > 2 ? '#64717e' : '#aebbc7', `M${84 + i * 16} 134 L${93 + i * 16} 134 L${93 + i * 16} ${176 + (2 - Math.abs(i - 2)) * 9} L${88.5 + i * 16} ${186 + (2 - Math.abs(i - 2)) * 9} L${84 + i * 16} ${176 + (2 - Math.abs(i - 2)) * 9}Z`, { w: 3 });
      pz(g, '#64717e', 'M112 14 L122 0 L132 14 L130 92 L122 98 L114 92Z', { s: 'M122 0 L140 0 L140 100 L122 100Z' }); ln(g, 'M150 44 L166 74 M158 44 L148 60', 3, '#3c4652');
      for (let i = 0; i < 7; i++) { const x = 72 + i * 17, y = 214 + Math.sin(i / 6 * 3.14) * 14; g.strokeStyle = T; g.lineWidth = 9; g.beginPath(); g.ellipse(x, y, 10, 6, i % 2 ? 0.5 : -0.2, 0, 7); g.stroke(); g.strokeStyle = '#c5d0da'; g.lineWidth = 4; g.stroke(); }
    },
    /* Espíritu de humo dentro de una máscara de hierro fundido, agrietada por el fuego. */
    fumarola(g) {
      for (const [d, c] of [['M40 150 Q-6 130 16 92 Q-6 52 44 44 Q52 4 100 18 Q134 -14 164 18 Q214 8 212 54 Q250 76 226 112 Q240 146 200 156Z', '#3a3046'], ['M56 136 Q18 118 38 86 Q28 52 68 52 Q84 20 118 34 Q150 14 170 46 Q208 48 200 86 Q220 118 184 138Z', '#5d5170']]) pz(g, c, d, { s: 'M150 0 L250 0 L250 170 L160 170 Q190 80 150 0Z' });
      ln(g, 'M36 76 Q34 60 50 58 M84 44 Q92 32 106 38 M176 54 Q190 56 190 70', 5, '#9587aa');
      pz(g, '#7a3a20', 'M14 240 L30 186 Q70 164 120 164 Q172 164 210 186 L226 240Z', { s: 'M140 160 L230 160 L230 240 L156 240Z', l: 'M30 188 Q70 168 118 168 L118 176 Q70 178 38 198Z' });
      for (let i = 0; i < 6; i++) ci(g, '#e59a55', 40 + i * 32, 200 - Math.sin((i + 0.5) / 6 * 3.14) * 14, 5, 2.5);
      pz(g, '#4c4250', 'M66 74 L92 58 L120 66 L148 58 L176 74 L184 116 L166 164 L140 190 L102 190 L76 164 L58 116Z', { s: 'M132 50 L196 50 L196 200 L126 200 L146 130Z', l: 'M68 78 L92 62 L116 70 L110 78 L92 72 L74 88Z' });
      brillo(g, 92, 108, 40, 'rgba(255,140,20,.8)'); brillo(g, 150, 108, 40, 'rgba(255,140,20,.8)'); brillo(g, 121, 160, 46, 'rgba(255,90,10,.8)');
      pz(g, '#ffd23f', 'M68 92 L108 112 L104 122 L80 116Z', { w: 4 }); pz(g, '#ffd23f', 'M174 92 L134 112 L138 122 L162 116Z', { w: 4 }); pz(g, '#fff6d0', 'M84 104 L100 113 L96 116 L86 112Z', { w: 0 }); pz(g, '#fff6d0', 'M158 104 L142 113 L146 116 L156 112Z', { w: 0 });
      pz(g, '#e0400f', 'M80 146 L104 138 L138 138 L162 146 L142 176 L100 176Z', {}); pz(g, '#ffb02e', 'M96 172 L104 150 L112 164 L121 144 L130 164 L138 150 L146 172Z', { w: 0 });
      for (const [a, b, c] of [[88, 144, 164], [104, 138, 176], [121, 138, 176], [138, 138, 176], [154, 144, 164]]) ln(g, `M${a} ${b} L${a} ${c}`, 5);
      ln(g, 'M120 68 L114 84 L124 94 L118 108', 5); ln(g, 'M120 68 L114 84 L124 94 L118 108', 2.4, '#ff8a1f'); ln(g, 'M172 128 L160 132 L164 142', 4.5); ln(g, 'M172 128 L160 132 L164 142', 2, '#ff8a1f');
    },
    /* Baronesa: pómulos altos, melena electrizada, lente de cuarzo y cuello de bobinas. */
    ohm(g) {
      pz(g, '#e9e2ff', 'M84 92 L58 84 L70 66 L36 48 L70 42 L52 10 L92 26 L104 0 L126 20 L158 -4 L160 26 L204 18 L182 48 L222 62 L188 78 L206 108 L168 104 L160 130 L90 120Z', { s: 'M140 0 L240 0 L240 130 L150 130 L170 70Z', b: 0.66 });
      ln(g, 'M96 40 L104 60 M126 28 L126 54 M156 36 L146 60 M178 56 L162 72', 3.5, '#8c7ac9');
      pz(g, '#3a1a66', 'M12 240 L30 206 L82 184 L160 182 L212 204 L230 240Z', { s: 'M140 170 L240 170 L240 240 L150 240Z' });
      pz(g, '#c89a8c', 'M100 150 L146 146 L150 204 L122 222 L98 202Z', { w: 3 });
      pz(g, '#f0cdbd', 'M88 76 Q120 54 158 74 Q168 104 158 132 L128 172 L112 172 L88 142 L78 122 L84 108Z', { s: 'M146 60 L180 60 L180 180 L118 180 L136 146 L146 126Z', b: 0.7 });
      pz(g, '#d49c90', 'M92 134 L112 146 L106 156Z', { w: 0 }); pz(g, '#a86f70', 'M156 124 L136 144 L138 154Z', { w: 0 });
      pz(g, '#fffaf0', 'M84 106 L106 102 L108 110 Q94 114 84 106Z', { w: 3 }); ci(g, '#7a3fd0', 97, 107, 4.4, 0); pz(g, T, 'M80 104 L108 98 L108 103 L86 108Z', { w: 0 });
      ln(g, 'M80 96 L108 88', 5); ln(g, 'M126 86 L156 80', 5); pz(g, '#8c4fd6', 'M84 100 L106 93 L106 98 L86 104Z', { w: 0 });
      ln(g, 'M114 104 L106 128 L116 132', 3.5, '#8a5450');
      brillo(g, 140, 106, 38, 'rgba(90,230,255,.85)'); ci(g, '#ffc12e', 140, 106, 18, 4); ci(g, '#5fe6ff', 140, 106, 12.5, 3); ln(g, 'M133 101 L140 95', 4, '#ffffff'); ln(g, 'M157 110 L172 120 L168 146', 4); ln(g, 'M157 110 L172 120 L168 146', 1.8, '#ffc12e');
      pz(g, '#a3123f', 'M98 148 L114 144 L120 147 L138 138 L122 156 Q108 158 98 148Z', { w: 3 }); ln(g, 'M100 148 L120 149 L138 138', 2.2);
      pz(g, '#6a35ad', 'M104 238 L70 196 L52 132 L92 168 L118 214Z', { l: 'M52 132 L62 142 L80 194 L72 196Z' }); pz(g, '#6a35ad', 'M126 238 L162 196 L190 130 L152 164 L128 212Z', { s: 'M160 140 L196 120 L190 200 L130 240 L150 196Z' });
      for (const [x, s] of [[30, 1], [212, 0.8]]) { for (let i = 0; i < 4; i++) pz(g, CN.tono(i % 2 ? '#c98a3a' : '#ffc12e', s), `M${x - 12} ${206 - i * 10} L${x + 12} ${206 - i * 10} L${x + 12} ${197 - i * 10} L${x - 12} ${197 - i * 10}Z`, { w: 2.5 }); brillo(g, x, 156, 26, 'rgba(120,240,255,.8)'); ci(g, '#d6f8ff', x, 157, 10); }
      for (const w of [5, 2]) ln(g, 'M30 146 L22 124 L36 114 L26 90 M212 146 L222 128 L208 118 L218 96', w, w > 3 ? '#4d9fe0' : '#eaffff');
      ci(g, '#5fe6ff', 122, 226, 7);
    },
  };

  /** Dibuja el retrato en un canvas cuadrado: trama de cómic y líneas de velocidad. */
  CN.retrato = (canvas, id) => {
    const g = canvas.getContext('2d'), c = CN.piloto(id).color, e = canvas.width / 240;
    g.setTransform(e, 0, 0, e, 0, 0);
    const f = g.createLinearGradient(0, 0, 240, 240); f.addColorStop(0, CN.tono(c, 0.95)); f.addColorStop(1, CN.tono(c, 0.3));
    g.fillStyle = f; g.fillRect(0, 0, 240, 240);
    g.fillStyle = CN.tono(c, 0.36);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const r = (x + y) * 0.1; g.beginPath(); g.arc(x * 10 + (y % 2) * 5, y * 10 + 5, r, 0, 7); g.fill(); }
    g.save(); RET[id](g); g.restore();
  };
})(window.CN);
