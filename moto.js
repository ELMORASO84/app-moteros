// Dibujo de la moto con la placa del usuario.
export const dibujo = (placa) => `<svg class="moto" viewBox="0 0 440 262" role="img" aria-label="Dibujo de tu moto con placa ${placa || 'sin escribir'}">
<path d="M0 176 70 118l44 30 70-76 66 66 46-40 144 92v72H0z" fill="#5b80f3"/><path d="M0 206 96 150l72 40 98-46 70 38 104-34v114H0z" fill="#2c50d2"/>
<path d="M-900 206H1340v56H-900z" fill="#2c50d2"/><path d="M-900 236H1340v26H-900z" fill="#1533a3"/>
<ellipse cx="222" cy="239" rx="186" ry="8" fill="#0d2378"/>
<g fill="none" stroke="#11152b"><circle cx="98" cy="190" r="42" stroke-width="15"/><circle cx="342" cy="190" r="42" stroke-width="15"/></g>
<g fill="none" stroke="#c9d2f5" stroke-width="3"><circle cx="98" cy="190" r="32"/><circle cx="342" cy="190" r="32"/><path d="M98 158v64M66 190h64M75 167l46 46M121 167l-46 46M342 158v64M310 190h64M319 167l46 46M365 167l-46 46"/></g>
<circle cx="342" cy="190" r="17" fill="none" stroke="#8e9ac9" stroke-width="5"/><circle cx="98" cy="190" r="13" fill="#8e9ac9"/>
<path d="M98 190l98-10" stroke="#8e9ac9" stroke-width="11" stroke-linecap="round"/><path d="M98 182l98-9M98 199l98-9" stroke="#11152b" stroke-width="2.5"/>
<path d="M342 190 300 88" stroke="#e8ecfb" stroke-width="10" stroke-linecap="round"/><path d="M336 176 315 124" stroke="#8e9ac9" stroke-width="14" stroke-linecap="round"/>
<path d="M294 146q48-20 86 14l-6 6q-34-22-76-8z" fill="#e3342b"/>
<path d="M186 126h92l14 34-22 42h-76l-16-34z" fill="#262c4d"/><path d="M212 128h48l8 40h-50z" fill="#525c8c"/><path d="M212 138h51M213 148h52M215 158h52" stroke="#262c4d" stroke-width="4"/>
<circle cx="214" cy="184" r="18" fill="#8e9ac9"/><circle cx="214" cy="184" r="9" fill="#525c8c"/>
<path d="M262 160q18 48-24 50H96" fill="none" stroke="#c9d2f5" stroke-width="9" stroke-linecap="round"/><path d="M150 210H70l-8-12h88z" fill="#e8ecfb"/>
<path d="M150 124 116 176" stroke="#ffd21f" stroke-width="9" stroke-dasharray="5 3"/>
<path d="M66 96q42-6 84 10l44 4-8 22-52-4q-34-20-68-24z" fill="#b8201b"/><path d="M60 92q50-14 96 8 26 10 48 4l4 12q-30 10-62 0-40-16-86-16z" fill="#11152b"/>
<path d="M196 122q-4-46 42-50 42-2 64 22l-10 28q-46 16-96 0z" fill="#e3342b"/><path d="M206 98q10-20 36-20 30 0 50 16-40-8-86 4z" fill="#ff7a6b"/><path d="M200 116q46 16 95-2l-3 8q-46 16-96 0z" fill="#b8201b"/>
<path d="M300 92 278 58l-22-4" fill="none" stroke="#11152b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M280 60 272 36" stroke="#11152b" stroke-width="4"/><ellipse cx="268" cy="32" rx="14" ry="8" fill="#11152b"/>
<path d="M300 78h22q18 6 18 22t-18 20h-14z" fill="#262c4d"/><path d="M322 80q16 6 16 20t-16 18z" fill="#fff3b8"/>
<path d="M66 96 40 88l-4 10 28 8z" fill="#ff7a6b"/><path d="M56 104 34 128" stroke="#11152b" stroke-width="5"/>
<g transform="translate(6 122)"><rect width="78" height="42" rx="5" fill="#ffd21f" stroke="#11152b" stroke-width="3"/><text x="39" y="29" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="22" textLength="${placa ? 62 : 0}" fill="#11152b">${placa || ''}</text></g>
<path d="M206 206 192 236" stroke="#11152b" stroke-width="6" stroke-linecap="round"/></svg>`;
