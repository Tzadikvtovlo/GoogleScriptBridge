// ==UserScript==
// @name         GoogleAppsScript
// @namespace    https://github.com/Tzadikvtovlo?tab=repositories
// @version      2.5
// @description  מוסיף כפתורי הורדה והעלאה לקבצי הקוד של גוגל סקריפט
// @author       צדיק וטוב לו & לומדעס
// @match        https://script.google.com/*
// @icon         https://www.gstatic.com/script/apps_script_1x_48dp.png
// @updateURL    https://raw.githubusercontent.com/Tzadikvtovlo/GoogleScriptBridge/main/GoogleAppsScriptBridge.user.js
// @downloadURL  https://raw.githubusercontent.com/Tzadikvtovlo/GoogleScriptBridge/main/GoogleAppsScriptBridge.user.js
// @grant        none

// ==/UserScript==

(function() {
    'use strict';

    if (window.innerWidth < 10 || window.innerHeight < 10) return;

    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    const clean = s => String(s || '').replace(/[\u200e\u200f]/g, '').trim();
    const safe = s => clean(s).replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, ' ').slice(0, 120) || 'code.gs';
    const visible = el => { if (!el) return false; return (el.offsetWidth > 0 || el.offsetHeight > 0); };

    // --- מערכת SVG ואייקונים (Line Icons בלבד) ---
    function createSVG(paths, width="24", height="24", color="#5f6368") {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("width", width);
        svg.setAttribute("height", height);
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", color);
        svg.setAttribute("stroke-width", "2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.style.transition = "stroke 0.2s ease";

        paths.forEach(p => {
            const el = document.createElementNS("http://www.w3.org/2000/svg", p.tag);
            for (let k in p.attrs) el.setAttribute(k, p.attrs[k]);
            svg.appendChild(el);
        });
        return svg;
    }

    const icons = {
        upload: [
            {tag: 'line', attrs: {x1: '12', y1: '11', x2: '12', y2: '2'}},
            {tag: 'polyline', attrs: {points: '8 6 12 2 16 6'}},
            {tag: 'polyline', attrs: {points: '3 14 12 17 21 14'}},
            {tag: 'polyline', attrs: {points: '3 18 12 21 21 18'}}
        ],
        download: [
            {tag: 'line', attrs: {x1: '12', y1: '2', x2: '12', y2: '11'}},
            {tag: 'polyline', attrs: {points: '8 7 12 11 16 7'}},
            {tag: 'polyline', attrs: {points: '3 14 12 17 21 14'}},
            {tag: 'polyline', attrs: {points: '3 18 12 21 21 18'}}
        ],
        file: [
            {tag: 'path', attrs: {d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'}},
            {tag: 'polyline', attrs: {points: '14 2 14 8 20 8'}}
        ],
        check: [
            {tag: 'polyline', attrs: {points: '20 6 9 17 4 12'}}
        ],
        x: [
            {tag: 'line', attrs: {x1: '18', y1: '6', x2: '6', y2: '18'}},
            {tag: 'line', attrs: {x1: '6', y1: '6', x2: '18', y2: '18'}}
        ]
    };

    function createSidebarButton(text, iconPaths, onClickCallback) {
        const btn = document.createElement('div');
        btn.setAttribute('role', 'button');
        btn.setAttribute('title', text);

        btn.style.cssText = `
            display: flex; align-items: center; width: 100%; height: 48px; cursor: pointer; color: #3c4043;
            transition: background-color 0.2s, color 0.2s; overflow: hidden; white-space: nowrap;
            padding-inline-start: 16px; gap: 20px; box-sizing: border-box; border-radius: 0 24px 24px 0;
        `;

        const iconWrapper = document.createElement('div');
        iconWrapper.style.cssText = 'display: flex; align-items: center; justify-content: center; flex-shrink: 0; width: 24px; height: 24px;';

        const svgIcon = createSVG(iconPaths, "24", "24", "#5f6368");
        iconWrapper.appendChild(svgIcon);

        const textSpan = document.createElement('span');
        textSpan.textContent = text;
        textSpan.style.cssText = 'font-family: "Google Sans", Roboto, Arial, sans-serif; font-size: 13px; font-weight: 500;';

        btn.append(iconWrapper, textSpan);

        btn.onmouseover = () => {
            btn.style.backgroundColor = 'rgba(26,115,232,0.08)';
            svgIcon.setAttribute('stroke', '#1a73e8'); textSpan.style.color = '#1a73e8';
        };
        btn.onmouseout = () => {
            btn.style.backgroundColor = 'transparent';
            svgIcon.setAttribute('stroke', '#5f6368'); textSpan.style.color = '#3c4043';
        };

        btn.addEventListener('click', onClickCallback);
        return btn;
    }

    function isEditPage() {
        try {
            const cleanUrl = window.location.href.split(/[?#]/)[0].replace(/\/+$/, '');
            const startsCorrectly = /^https:\/\/script\.google\.com(\/u\/\d+)?\/home\/projects\//.test(cleanUrl);
            return startsCorrectly && cleanUrl.endsWith('/edit');
        } catch (_) {
            return false;
        }
    }

    function getSidebarSettingsButton() {
        const projectSettingsSelectors = [
            '[aria-label*="Project Settings" i]',
            '[aria-label*="Project settings" i]',
            '[aria-label*="הגדרות הפרויקט"]',
            '[aria-label*="הגדרות פרויקט"]',
            '[aria-label*="הגדרות הפרוייקט"]',
            '[aria-label*="הגדרות פרוייקט"]'
        ];

        for (const sel of projectSettingsSelectors) {
            const list = document.querySelectorAll(sel);
            for (const el of list) {
                if (el.offsetWidth > 0 || el.offsetHeight > 0) {
                    return el;
                }
            }
        }

        const editorBtn = document.querySelector('[aria-label*="Editor" i], [aria-label*="עורך"]');
        if (editorBtn && editorBtn.parentElement) {
            const nav = editorBtn.parentElement;
            const children = Array.from(nav.children).filter(c => c.id !== 'gas-custom-tools-wrapper');
            if (children.length > 0) {
                const last = children[children.length - 1];
                if (last && (last.offsetWidth > 0 || last.offsetHeight > 0)) {
                    return last;
                }
            }
        }

        return null;
    }

    function isSettingsButton(el) {
        if (!el) return false;
        const aria = (el.getAttribute('aria-label') || '').toLowerCase();
        return aria.includes('settings') || aria.includes('הגדרות');
    }

    function createUI() {
        try {
            if (!document.body) return;

            const existing = document.getElementById('gas-custom-tools-wrapper');

            if (!isEditPage()) {
                if (existing) existing.remove();
                return;
            }

            if (existing && existing.isConnected) {
                const prev = existing.previousElementSibling;
                if (prev && isSettingsButton(prev) && (prev.offsetWidth > 0 || prev.offsetHeight > 0)) {
                    return;
                }
            }

            const settingsBtn = getSidebarSettingsButton();
            if (!settingsBtn) return;

            if (existing) existing.remove();

            const toolsWrapper = document.createElement('div');
            toolsWrapper.id = 'gas-custom-tools-wrapper';
            toolsWrapper.style.cssText = 'display: flex; flex-direction: column; width: 100%; margin-top: 4px; padding: 0;';

            toolsWrapper.appendChild(createSidebarButton('העלאת קבצי קוד', icons.upload, openUploadModal));
            toolsWrapper.appendChild(createSidebarButton('הורדת קבצי הקוד', icons.download, openDownloadModal));

            settingsBtn.insertAdjacentElement('afterend', toolsWrapper);
        } catch (err) {
            console.error('[GAS Suite] createUI Error:', err);
        }
    }

    function createOverlay() {
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(0, 0, 0, 0.4); backdrop-filter: blur(4px);
            z-index: 2147483647; display: flex; justify-content: center; align-items: center;
            font-family: "Google Sans", Roboto, Arial, sans-serif; direction: rtl;
        `;
        return overlay;
    }

    // =========================================================================
    // עזרי Monaco, גילוי קבצים, והורדת ZIP/קבצים משותפים
    // =========================================================================
    const extractName = el => {
        const raw = clean(el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.textContent);
        const matches = [...raw.matchAll(/([^\n]+?\.(?:gs|html|json))(?=\n|$)/ig)];
        return matches.length === 1 ? safe(matches[0][1]) : '';
    };

    const discoverFiles = (overlay) => {
        const result = new Map();
        const collect = (pool) => {
            for (const rawEl of pool) {
                if (overlay && overlay.contains(rawEl)) continue;
                if (!visible(rawEl)) continue;
                const name = extractName(rawEl);
                if (!name) continue;
                const el = rawEl.closest('[role="option"], [role="treeitem"]') || rawEl;
                const score = el.offsetWidth * el.offsetHeight;
                const old = result.get(name);
                if (!old || score < old.score) result.set(name, { el, score });
            }
        };
        collect(document.querySelectorAll('[role="listbox"] [role="option"], [role="option"], [role="treeitem"], li[title], div[title], span[title], .as-file-list-item'));
        if (result.size === 0) collect(document.querySelectorAll('*'));
        return [...result].map(([name, x]) => ({ name, el: x.el, status: '', selected: true }));
    };

    const getMonacoWindows = () => {
        const found = [];
        const visit = w => {
            try {
                if (w.monaco && w.monaco.editor) found.push(w);
                for (let i = 0; i < w.frames.length; i++) visit(w.frames[i]);
            } catch (_) {}
        };
        visit(window);
        return found;
    };

    const getActiveMonaco = (wanted = '') => {
        for (const w of getMonacoWindows()) {
            const api = w.monaco.editor;
            const editors = typeof api.getEditors === 'function' ? api.getEditors() : [];
            for (const ed of editors) {
                try {
                    const model = ed.getModel(); if (!model) continue;
                    const uri = String(model.uri || '');
                    if ((wanted && uri.toLowerCase().includes(wanted.toLowerCase().replace(/\.(gs|html|json)$/i, ''))) || ed.hasTextFocus() || (ed.getDomNode() && visible(ed.getDomNode()))) {
                        return { ed, model, uri, value: model.getValue(), api };
                    }
                } catch (_) {}
            }
        }
        return null;
    };

    const readMonaco = (wanted) => {
        const active = getActiveMonaco(wanted);
        return active ? { value: active.value, uri: active.uri } : null;
    };

    const getAllMonacoModelsCount = () => {
        let count = 0;
        for (const w of getMonacoWindows()) {
            try {
                if (typeof w.monaco.editor.getModels === 'function') count += w.monaco.editor.getModels().length;
            } catch (_) {}
        }
        return count;
    };

    async function writeToMonaco(content) {
        const cleanContent = content.replace(/\r\n/g, '\n').replace(/\r/g, '');
        const active = getActiveMonaco();
        if (active && active.ed && active.model) {
            try {
                active.ed.pushUndoStop?.();
                const fullRange = active.model.getFullModelRange();
                if (typeof active.ed.executeEdits === 'function' && fullRange) {
                    active.ed.executeEdits('gas-bridge', [{ range: fullRange, text: cleanContent }]);
                } else {
                    active.model.setValue(cleanContent);
                }
                active.ed.pushUndoStop?.();
                if (active.model.getValue() === cleanContent) return true;
            } catch (e) {
                console.warn('[GAS Bridge] Monaco API write fallback:', e);
            }
        }

        const monacoInput = document.querySelector('.monaco-editor textarea.inputarea');
        if (monacoInput) {
            monacoInput.focus(); await sleep(150);
            document.execCommand('selectAll', false, null); await sleep(150);
            const dt = new DataTransfer(); dt.setData('text/plain', cleanContent);
            const pasteEvent = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
            if (!monacoInput.dispatchEvent(pasteEvent)) {
                document.execCommand('insertText', false, cleanContent);
            }
            await sleep(300);
            return true;
        }
        return false;
    }

    async function saveAppsScriptProject() {
        const saveBtn = document.querySelector('[aria-label*="שמירת הפרויקט" i], [aria-label*="Save project" i]');
        if (saveBtn && !saveBtn.disabled && saveBtn.getAttribute('aria-disabled') !== 'true') {
            saveBtn.click();
            for (let i = 0; i < 15; i++) {
                await sleep(200);
                if (saveBtn.disabled || saveBtn.getAttribute('aria-disabled') === 'true') break;
            }
            return true;
        }
        const monacoInput = document.querySelector('.monaco-editor textarea.inputarea');
        if (monacoInput) {
            monacoInput.focus();
            monacoInput.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', keyCode: 83, which: 83, ctrlKey: true, bubbles: true, cancelable: true }));
            await sleep(600);
        }
        return false;
    }

    const activateFile = async (f, overlay, isCancelledFn) => {
        if ((isCancelledFn && isCancelledFn()) || (overlay && !overlay.isConnected)) return;
        try { f.el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
        const r = f.el.getBoundingClientRect();
        const x = Math.max(0, Math.min(innerWidth - 1, r.left + r.width / 2));
        const y = Math.max(0, Math.min(innerHeight - 1, r.top + r.height / 2));
        const hit = document.elementFromPoint(x, y) || f.el;
        const candidates = [hit, f.el, hit.parentElement, f.el.parentElement].filter(e => e && (!overlay || !overlay.contains(e)));
        for (const e of candidates) {
            if ((isCancelledFn && isCancelledFn()) || (overlay && !overlay.isConnected)) return;
            try {
                e.scrollIntoView({ block: 'nearest' }); e.focus?.();
                for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
                    e.dispatchEvent(new MouseEvent(type, { view: window, bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }));
                }
                e.click?.(); await sleep(120);
            } catch (_) {}
        }
    };

    const waitForContent = async (name, beforeSignature, overlay, isCancelledFn) => {
        let last = null, stable = 0;
        for (let attempt = 1; attempt <= 20; attempt++) {
            if ((isCancelledFn && isCancelledFn()) || (overlay && !overlay.isConnected)) return null;
            await sleep(attempt === 1 ? 350 : 180);
            if ((isCancelledFn && isCancelledFn()) || (overlay && !overlay.isConnected)) return null;
            const current = readMonaco(name);
            if (current) {
                const sig = current.uri + '|' + current.value.length + '|' + current.value.slice(0, 64);
                if (!beforeSignature || sig !== beforeSignature) {
                    if (last && current.value === last.value) stable++; else stable = 0;
                    last = current;
                    if (stable >= 2) return current;
                }
            }
        }
        return last;
    };

    const downloadBlob = (name, blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    };

    const downloadOne = (name, text) => {
        downloadBlob(name, new Blob([text], { type: 'text/plain;charset=utf-8' }));
    };

    // --- בונה ZIP עצמאי ללא תלויות חיצוניות (כולל תמיכת UTF-8 לשמות בעברית) ---
    let crcTable = null;
    function crc32(bytes) {
        if (!crcTable) {
            crcTable = new Uint32Array(256);
            for (let n = 0; n < 256; n++) {
                let c = n;
                for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
                crcTable[n] = c >>> 0;
            }
        }
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function buildZip(entries) {
        const enc = new TextEncoder();
        const now = new Date();
        const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
        const dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

        const localParts = [];
        const centralParts = [];
        let offset = 0;

        for (const entry of entries) {
            const nameBytes = enc.encode(entry.name);
            const data = entry.bytes;
            const crc = crc32(data);
            const size = data.length;

            const lfh = new Uint8Array(30 + nameBytes.length);
            const lv = new DataView(lfh.buffer);
            lv.setUint32(0, 0x04034b50, true);
            lv.setUint16(4, 20, true);
            lv.setUint16(6, 0x0800, true); // UTF-8 flag
            lv.setUint16(8, 0, true);      // STORE
            lv.setUint16(10, dosTime, true);
            lv.setUint16(12, dosDate, true);
            lv.setUint32(14, crc, true);
            lv.setUint32(18, size, true);
            lv.setUint32(22, size, true);
            lv.setUint16(26, nameBytes.length, true);
            lv.setUint16(28, 0, true);
            lfh.set(nameBytes, 30);

            localParts.push(lfh, data);

            const cdh = new Uint8Array(46 + nameBytes.length);
            const cv = new DataView(cdh.buffer);
            cv.setUint32(0, 0x02014b50, true);
            cv.setUint16(4, 20, true);
            cv.setUint16(6, 20, true);
            cv.setUint16(8, 0x0800, true); // UTF-8 flag
            cv.setUint16(10, 0, true);
            cv.setUint16(12, dosTime, true);
            cv.setUint16(14, dosDate, true);
            cv.setUint32(16, crc, true);
            cv.setUint32(20, size, true);
            cv.setUint32(24, size, true);
            cv.setUint16(28, nameBytes.length, true);
            cv.setUint16(30, 0, true);
            cv.setUint16(32, 0, true);
            cv.setUint16(34, 0, true);
            cv.setUint16(36, 0, true);
            cv.setUint32(38, 0, true);
            cv.setUint32(42, offset, true);
            cdh.set(nameBytes, 46);

            centralParts.push(cdh);
            offset += lfh.length + size;
        }

        const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
        const eocd = new Uint8Array(22);
        const ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054b50, true);
        ev.setUint16(4, 0, true);
        ev.setUint16(6, 0, true);
        ev.setUint16(8, entries.length, true);
        ev.setUint16(10, entries.length, true);
        ev.setUint32(12, cdSize, true);
        ev.setUint32(16, offset, true);
        ev.setUint16(20, 0, true);

        return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
    }

    // =========================================================================
    // מודול 1: העלאת קבצים (Upload & Inject עם טיפול בכפילויות, Monaco וביטול)
    // =========================================================================
    let uploadOverlay;
    let pendingUploadItems = [];
    let isUploading = false;
    let isUploadCancelled = false;

    function openUploadModal() {
        if (uploadOverlay) uploadOverlay.remove();
        uploadOverlay = createOverlay();
        pendingUploadItems = [];
        isUploading = false;
        isUploadCancelled = false;

        const modal = document.createElement('div');
        modal.style.cssText = `
            background: #ffffff; width: 600px; max-width: 92%; border-radius: 24px;
            box-shadow: 0 24px 40px rgba(0,0,0,0.2); text-align: center;
            position: relative; display: flex; flex-direction: column; overflow: hidden;
            transition: all 0.3s ease;
        `;

        const closeBtn = document.createElement('button');
        closeBtn.appendChild(createSVG(icons.x, "20", "20", "#5f6368"));
        closeBtn.style.cssText = 'position: absolute; top: 16px; right: 16px; background: none; border: none; cursor: pointer; padding: 4px; border-radius: 50%; z-index: 10;';
        closeBtn.onmouseover = () => closeBtn.style.background = '#f1f3f4';
        closeBtn.onmouseout = () => closeBtn.style.background = 'none';
        const cancelAndCloseUpload = () => {
            isUploadCancelled = true;
            isUploading = false;
            uploadOverlay.remove();
        };
        closeBtn.onclick = cancelAndCloseUpload;
        modal.appendChild(closeBtn);

        const viewDrag = document.createElement('div');
        viewDrag.style.cssText = 'padding: 50px 40px; border: 2px dashed #a8c7fa; margin: 20px; border-radius: 16px; background: #fcfcfc; cursor: pointer; transition: background 0.2s, border-color 0.2s;';

        const upIcon = createSVG(icons.upload, "56", "56", "#1a73e8");
        upIcon.style.marginBottom = "16px";

        const title1 = document.createElement('h2');
        title1.style.cssText = 'color: #202124; margin: 0 0 8px 0; font-size: 22px; font-weight: 400; pointer-events: none;';
        title1.textContent = 'העלאת קבצים לפרויקט';

        const sub1 = document.createElement('p');
        sub1.style.cssText = 'font-size: 14px; color: #5f6368; margin: 0 0 16px 0; line-height: 1.5; pointer-events: none;';
        sub1.appendChild(document.createTextNode('גרור לכאן קבצי קוד או '));
        const clickSpan = document.createElement('span');
        clickSpan.textContent = 'לחץ לבחירה מהמחשב';
        clickSpan.style.cssText = 'color: #1a73e8; font-weight: 500; text-decoration: underline;';
        sub1.appendChild(clickSpan);

        viewDrag.append(upIcon, title1, sub1);

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.multiple = true;
        fileInput.style.display = 'none';

        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) handleFilesSelected(Array.from(e.target.files));
            fileInput.value = '';
        });
        viewDrag.addEventListener('click', () => fileInput.click());

        const viewConfirm = document.createElement('div');
        viewConfirm.style.cssText = 'display: none; flex-direction: column; padding: 30px 36px; text-align: center;';

        const confTitle = document.createElement('h2');
        confTitle.style.cssText = 'color: #202124; margin: 0 0 14px 0; font-size: 20px; font-weight: 500;';

        const conflictBar = document.createElement('div');
        conflictBar.style.cssText = 'display: none; justify-content: space-between; align-items: center; margin-bottom: 10px; background: #fef7e0; padding: 8px 12px; border-radius: 8px; border: 1px solid #fbbc04; font-size: 13px; color: #3c4043;';
        const conflictInfo = document.createElement('span');
        conflictInfo.style.fontWeight = '500';
        const globalConflictSelect = document.createElement('select');
        globalConflictSelect.style.cssText = 'padding: 4px 8px; border: 1px solid #dadce0; border-radius: 4px; font-family: inherit; font-size: 12px; background: #fff; outline: none;';
        [
            { v: 'overwrite', t: 'החל על הכל: עדכון (דריסה)' },
            { v: 'skip', t: 'החל על הכל: דילוג' },
            { v: 'rename', t: 'החל על הכל: חדש (הוספת מספר)' }
        ].forEach(o => {
            const opt = document.createElement('option'); opt.value = o.v; opt.textContent = o.t;
            globalConflictSelect.appendChild(opt);
        });
        conflictBar.append(conflictInfo, globalConflictSelect);

        const fileList = document.createElement('div');
        fileList.style.cssText = 'width: 100%; max-height: 240px; overflow-y: auto; border: 1px solid #dadce0; border-radius: 8px; margin-bottom: 20px; background: #fff;';

        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display: flex; gap: 12px; justify-content: center;';

        const btnInject = document.createElement('button');
        btnInject.textContent = 'התחל הזרקה';
        btnInject.style.cssText = 'padding: 10px 24px; background: #1a73e8; color: white; border: none; border-radius: 20px; cursor: pointer; font-size: 14px; font-weight: 500; flex: 1;';

        const btnCancel = document.createElement('button');
        btnCancel.textContent = 'ביטול';
        btnCancel.style.cssText = 'padding: 10px 24px; background: transparent; color: #5f6368; border: 1px solid #dadce0; border-radius: 20px; cursor: pointer; font-size: 14px; font-weight: 500; flex: 1;';

        btnRow.append(btnCancel, btnInject);
        viewConfirm.append(confTitle, conflictBar, fileList, btnRow);

        modal.append(viewDrag, fileInput, viewConfirm);
        uploadOverlay.appendChild(modal);
        document.body.appendChild(uploadOverlay);

        uploadOverlay.addEventListener('click', (e) => {
            if (e.target === uploadOverlay && !isUploading) uploadOverlay.remove();
        });

        viewDrag.addEventListener('dragover', (e) => { e.preventDefault(); viewDrag.style.borderColor = '#1a73e8'; viewDrag.style.background = '#e8f0fe'; });
        viewDrag.addEventListener('dragleave', (e) => { e.preventDefault(); viewDrag.style.borderColor = '#a8c7fa'; viewDrag.style.background = '#fcfcfc'; });
        viewDrag.addEventListener('drop', (e) => {
            e.preventDefault();
            viewDrag.style.borderColor = '#a8c7fa'; viewDrag.style.background = '#fcfcfc';
            if (e.dataTransfer.files.length > 0) handleFilesSelected(Array.from(e.dataTransfer.files));
        });

        let existingByBase = new Map();

        function recomputeResolvedNames() {
            const used = new Set(existingByBase.keys());
            for (const item of pendingUploadItems) {
                if (item.action === 'overwrite' && item.existing) {
                    item.resolvedName = item.existing.baseName;
                } else if (item.action === 'skip') {
                    item.resolvedName = item.baseName;
                } else if (item.action === 'rename' || used.has(item.baseName.toLowerCase())) {
                    let n = 2;
                    let candidate = `${item.baseName}_${n}`;
                    while (used.has(candidate.toLowerCase())) {
                        n++;
                        candidate = `${item.baseName}_${n}`;
                    }
                    item.resolvedName = candidate;
                    used.add(candidate.toLowerCase());
                } else {
                    item.resolvedName = item.baseName;
                    used.add(item.baseName.toLowerCase());
                }
            }
        }

        function renderUploadList() {
            fileList.textContent = '';
            if (pendingUploadItems.length === 0) {
                viewConfirm.style.display = 'none';
                viewDrag.style.display = 'block';
                return;
            }
            recomputeResolvedNames();

            const conflicts = pendingUploadItems.filter(it => it.existing);
            if (conflicts.length > 0) {
                conflictBar.style.display = 'flex';
                conflictInfo.textContent = `${conflicts.length} קבצים קיימים כבר בפרויקט:`;
                globalConflictSelect.disabled = isUploading;
            } else {
                conflictBar.style.display = 'none';
            }

            if (!isUploading) {
                confTitle.textContent = `${pendingUploadItems.length} קבצים ממתינים להזרקה`;
            }

            pendingUploadItems.forEach((item, i) => {
                const row = document.createElement('div');
                row.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #f1f3f4;';

                const icon = createSVG(icons.file, "18", "18", "#5f6368");
                icon.style.flexShrink = "0";

                const nameWrap = document.createElement('div');
                nameWrap.style.cssText = 'flex: 1; min-width: 0; text-align: left; direction: ltr; display: flex; flex-direction: column;';
                const nameSpan = document.createElement('span');
                nameSpan.textContent = item.file.name;
                nameSpan.style.cssText = 'font-family: monospace; font-size: 13px; color: #3c4043; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';
                nameWrap.appendChild(nameSpan);

                if (item.existing && item.action === 'rename' && item.resolvedName !== item.baseName) {
                    const newHint = document.createElement('span');
                    newHint.textContent = `→ ${item.resolvedName}.gs`;
                    newHint.style.cssText = 'font-family: monospace; font-size: 11px; color: #1a73e8;';
                    nameWrap.appendChild(newHint);
                }

                row.append(icon, nameWrap);

                if (item.existing && !item.status) {
                    const sel = document.createElement('select');
                    sel.disabled = isUploading;
                    sel.style.cssText = 'padding: 3px 6px; border: 1px solid #dadce0; border-radius: 4px; font-family: inherit; font-size: 12px; background: #fff; color: #3c4043; flex-shrink: 0;';
                    [
                        { v: 'overwrite', t: 'עדכון (דריסה)' },
                        { v: 'skip', t: 'דילוג' },
                        { v: 'rename', t: 'חדש (הוספת מספר)' }
                    ].forEach(o => {
                        const opt = document.createElement('option');
                        opt.value = o.v; opt.textContent = o.t;
                        if (item.action === o.v) opt.selected = true;
                        sel.appendChild(opt);
                    });
                    sel.onchange = (e) => {
                        item.action = e.target.value;
                        renderUploadList();
                    };
                    row.appendChild(sel);
                }

                if (item.status) {
                    const st = document.createElement('span');
                    st.textContent = item.status;
                    const color = item.status.includes('✓') ? '#188038' : (item.status.includes('✗') ? '#d93025' : '#5f6368');
                    st.style.cssText = `font-size: 12px; font-weight: 500; flex-shrink: 0; color: ${color};`;
                    row.appendChild(st);
                } else {
                    const delBtn = document.createElement('button');
                    delBtn.disabled = isUploading;
                    delBtn.appendChild(createSVG(icons.x, "16", "16", "#d93025"));
                    delBtn.style.cssText = 'background: none; border: none; cursor: pointer; padding: 4px; flex-shrink: 0;';
                    delBtn.onclick = () => { pendingUploadItems.splice(i, 1); renderUploadList(); };
                    row.appendChild(delBtn);
                }

                fileList.appendChild(row);
            });
        }

        globalConflictSelect.onchange = (e) => {
            const val = e.target.value;
            pendingUploadItems.forEach(item => {
                if (item.existing) item.action = val;
            });
            renderUploadList();
        };

        function handleFilesSelected(files) {
            const existingFiles = discoverFiles(uploadOverlay);
            existingByBase = new Map();
            existingFiles.forEach(ef => {
                const base = ef.name.replace(/\.(gs|html|json)$/i, '');
                existingByBase.set(base.toLowerCase(), { name: ef.name, baseName: base, el: ef.el });
            });

            pendingUploadItems = files.map(file => {
                const baseName = file.name.replace(/\.[^/.]+$/, "");
                const existing = existingByBase.get(baseName.toLowerCase()) || null;
                return {
                    file,
                    baseName,
                    existing,
                    action: existing ? 'overwrite' : 'create',
                    resolvedName: baseName,
                    status: ''
                };
            });

            viewDrag.style.display = 'none';
            viewConfirm.style.display = 'flex';
            renderUploadList();
        }

        btnCancel.onclick = () => {
            if (isUploading) {
                cancelAndCloseUpload();
            } else {
                pendingUploadItems = [];
                renderUploadList();
            }
        };

        btnInject.onclick = async () => {
            if (isUploading || pendingUploadItems.length === 0) return;

            isUploading = true;
            isUploadCancelled = false;
            btnInject.disabled = true;
            btnInject.textContent = 'מזריק...';
            confTitle.textContent = 'מזריק קבצים לפרויקט...';
            renderUploadList();

            const cancelled = () => isUploadCancelled || !uploadOverlay.isConnected;
            let anyWritten = false;

            for (let i = 0; i < pendingUploadItems.length; i++) {
                if (cancelled()) return;
                const item = pendingUploadItems[i];

                if (item.action === 'skip') {
                    item.status = 'דולג';
                    renderUploadList();
                    continue;
                }

                const content = await item.file.text();
                if (cancelled()) return;

                let ok = false;
                if (item.action === 'overwrite' && item.existing) {
                    item.status = 'מעדכן...';
                    renderUploadList();
                    ok = await overwriteGasFile(item.existing.name, content, cancelled);
                    item.status = ok ? 'עודכן ✓' : 'שגיאה ✗';
                } else {
                    item.status = 'מזריק...';
                    renderUploadList();
                    ok = await createGasFile(item.resolvedName, content, cancelled);
                    item.status = ok ? 'הוזרק ✓' : 'שגיאה ✗';
                }

                if (ok) anyWritten = true;
                if (cancelled()) return;
                renderUploadList();

                if (document.activeElement) document.activeElement.blur();
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
                await sleep(200);
            }

            if (cancelled()) return;
            if (anyWritten) {
                confTitle.textContent = 'שומר בפרויקט...';
                await saveAppsScriptProject();
            }

            if (cancelled()) return;
            isUploading = false;
            btnCancel.disabled = true;
            closeBtn.style.display = 'none';
            btnInject.textContent = 'הסתיים ✓';
            confTitle.textContent = 'הזרקת הקבצים הסתיימה בהצלחה!';
            setTimeout(() => { if (uploadOverlay.isConnected) uploadOverlay.remove(); }, 2000);
        };
    }

    async function overwriteGasFile(existingFullName, content, isCancelledFn) {
        try {
            const currentFiles = discoverFiles(uploadOverlay);
            const target = currentFiles.find(f => f.name.toLowerCase() === existingFullName.toLowerCase());
            if (!target) return false;

            const alreadySelected = target.el.getAttribute('aria-selected') === 'true' || target.el.getAttribute('aria-current') === 'true';
            if (!alreadySelected) {
                const before = readMonaco('');
                const beforeSig = before ? before.uri + '|' + before.value.length + '|' + before.value.slice(0, 64) : '';
                await activateFile(target, uploadOverlay, isCancelledFn);
                if (isCancelledFn()) return false;
                const loaded = await waitForContent(target.name, beforeSig, uploadOverlay, isCancelledFn);
                if (!loaded) return false;
            }
            if (isCancelledFn()) return false;
            const ok = await writeToMonaco(content);
            await sleep(200);
            return ok;
        } catch (err) {
            console.error(`Error overwriting ${existingFullName}:`, err);
            return false;
        }
    }

    async function createGasFile(name, content, isCancelledFn) {
        try {
            let addBtn = null;
            for (let i = 0; i < 10; i++) {
                if (isCancelledFn && isCancelledFn()) return false;
                const addBtns = Array.from(document.querySelectorAll('[aria-label="Add a file"], [aria-label="הוספת קובץ"]'));
                addBtn = addBtns.find(btn => btn.offsetWidth > 0 || btn.offsetHeight > 0);
                if (addBtn) break;
                await sleep(300);
            }
            if (!addBtn) return false;
            addBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            addBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
            addBtn.click();

            let scriptItem = null;
            for (let i = 0; i < 10; i++) {
                if (isCancelledFn && isCancelledFn()) return false;
                await sleep(250);
                const menuItems = Array.from(document.querySelectorAll('[role="menuitem"]'));
                scriptItem = menuItems.find(el => {
                    if (el.offsetWidth > 0 || el.offsetHeight > 0) {
                        const txt = (el.innerText || el.textContent || '').trim();
                        return txt === 'Script' || txt === 'סקריפט' || txt.includes('Script') || txt.includes('סקריפט');
                    }
                    return false;
                });
                if (scriptItem) break;
            }
            if (!scriptItem) return false;
            scriptItem.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            scriptItem.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
            scriptItem.click();

            let input = null;
            for (let i = 0; i < 15; i++) {
                if (isCancelledFn && isCancelledFn()) return false;
                await sleep(200);
                if (document.activeElement && document.activeElement.tagName === 'INPUT') { input = document.activeElement; break; }
            }
            if (!input) return false;

            const before = getActiveMonaco();
            const beforeUri = before ? before.uri : '';
            const beforeModels = getAllMonacoModelsCount();

            const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
            nativeInputValueSetter.call(input, name);
            input.dispatchEvent(new Event('input', { bubbles: true }));

            await sleep(200);
            if (isCancelledFn && isCancelledFn()) return false;
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
            input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));

            // המתנה חכמה עד שהמודל החדש נפתח ב-Monaco במקום המתנה קשיחה
            let ready = false;
            for (let i = 0; i < 50; i++) {
                if (isCancelledFn && isCancelledFn()) return false;
                await sleep(200);
                const cur = getActiveMonaco();
                const curModels = getAllMonacoModelsCount();
                if (cur && ((beforeUri && cur.uri !== beforeUri) || curModels > beforeModels)) {
                    await sleep(300); // מתן רגע לאתחול התבנית הדיפולטיבית של GAS
                    ready = true;
                    break;
                }
            }
            if (!ready) await sleep(2000);
            if (isCancelledFn && isCancelledFn()) return false;

            const cleanContent = content.replace(/\r\n/g, '\n').replace(/\r/g, '');
            const ok = await writeToMonaco(cleanContent);

            // אימות שתבנית ברירת מחדל מאוחרת לא דרסה את הקוד
            await sleep(300);
            if (isCancelledFn && isCancelledFn()) return false;
            const after = getActiveMonaco();
            if (after && after.value !== cleanContent) {
                await writeToMonaco(cleanContent);
            }
            return ok;
        } catch (err) {
            console.error(`Error injecting ${name}:`, err);
            return false;
        }
    }

    // =========================================================================
    // מודול 2: הורדת קבצים (Download & Extract + ZIP + ביטול בזמן אמת)
    // =========================================================================
    let dlOverlay, dlFileList = [], isDownloading = false, isCancelled = false;

    async function openDownloadModal() {
        if (dlOverlay) dlOverlay.remove();
        dlOverlay = createOverlay();
        isDownloading = false;
        isCancelled = false;

        const modal = document.createElement('div');
        modal.style.cssText = `
            background: #ffffff; width: 550px; max-width: 90%; border-radius: 24px;
            box-shadow: 0 24px 40px rgba(0,0,0,0.2); padding: 30px 40px; text-align: center;
            display: flex; flex-direction: column; position: relative;
        `;

        const closeBtn = document.createElement('button');
        closeBtn.appendChild(createSVG(icons.x, "20", "20", "#5f6368"));
        closeBtn.style.cssText = 'position: absolute; top: 16px; right: 16px; background: none; border: none; cursor: pointer; padding: 4px; border-radius: 50%; z-index: 10;';
        const cancelDownload = () => {
            isCancelled = true;
            isDownloading = false;
            dlOverlay.remove();
        };
        closeBtn.onclick = cancelDownload;
        modal.appendChild(closeBtn);

        const header = document.createElement('div');
        header.style.cssText = 'display: flex; align-items: center; justify-content: center; margin-bottom: 20px; gap: 12px;';
        const dlIcon = createSVG(icons.download, "32", "32", "#1a73e8");
        const title = document.createElement('h2');
        title.textContent = 'הורדת קבצי קוד';
        title.style.cssText = 'color: #202124; font-size: 22px; font-weight: 500; margin: 0;';
        header.append(dlIcon, title);

        const controls = document.createElement('div');
        controls.style.cssText = 'display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; align-items: center; margin-bottom: 12px; background: #f8f9fa; padding: 10px 16px; border-radius: 8px; border: 1px solid #dadce0;';

        const formatSelect = document.createElement('select');
        formatSelect.style.cssText = 'padding: 6px; border: 1px solid #dadce0; border-radius: 4px; font-family: inherit; font-size: 13px; outline: none; background: white;';

        const optTxt = document.createElement('option'); optTxt.textContent = 'המרה לטקסט (.txt)'; optTxt.value = 'txt';
        const optOrig = document.createElement('option'); optOrig.textContent = 'שמור בפורמט מקורי (.gs/.html)'; optOrig.value = 'orig';
        formatSelect.append(optTxt, optOrig);

        const labelAll = document.createElement('label');
        labelAll.style.cssText = 'display: flex; align-items: center; font-size: 13px; font-weight: 500; cursor: pointer; color: #3c4043;';
        const cbAll = document.createElement('input'); cbAll.type = 'checkbox'; cbAll.checked = true; cbAll.style.marginLeft = '8px';
        labelAll.append(cbAll, document.createTextNode('בחר הכל'));

        const labelZip = document.createElement('label');
        labelZip.style.cssText = 'display: flex; align-items: center; font-size: 13px; font-weight: 500; cursor: pointer; color: #3c4043;';
        const cbZip = document.createElement('input'); cbZip.type = 'checkbox'; cbZip.checked = true; cbZip.style.marginLeft = '8px';
        labelZip.append(cbZip, document.createTextNode('ארז כקובץ ZIP אחד'));

        controls.append(labelAll, labelZip, formatSelect);

        const listUI = document.createElement('div');
        listUI.style.cssText = 'width: 100%; max-height: 250px; overflow-y: auto; border: 1px solid #dadce0; border-radius: 8px; margin-bottom: 24px; background: #fff;';

        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display: flex; gap: 12px; justify-content: center;';
        const btnStart = document.createElement('button');
        btnStart.textContent = 'הורד נבחרים';
        btnStart.style.cssText = 'padding: 10px 24px; background: #1a73e8; color: white; border: none; border-radius: 20px; cursor: pointer; font-size: 14px; font-weight: 500; flex: 1;';
        const btnCancel = document.createElement('button');
        btnCancel.textContent = 'ביטול';
        btnCancel.style.cssText = 'padding: 10px 24px; background: transparent; color: #5f6368; border: 1px solid #dadce0; border-radius: 20px; cursor: pointer; font-size: 14px; font-weight: 500; flex: 1;';
        btnRow.append(btnCancel, btnStart);

        modal.append(header, controls, listUI, btnRow);
        dlOverlay.appendChild(modal);
        document.body.appendChild(dlOverlay);

        dlFileList = discoverFiles(dlOverlay);

        function renderDownloadList() {
            listUI.textContent = '';
            dlFileList.forEach(f => {
                const row = document.createElement('label');
                row.style.cssText = 'display: flex; align-items: center; padding: 8px 12px; border-bottom: 1px solid #f1f3f4; cursor: pointer; transition: background 0.2s;';
                row.onmouseover = () => row.style.background = '#f8fafd'; row.onmouseout = () => row.style.background = '#fff';

                const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = f.selected; cb.disabled = isDownloading;
                cb.style.marginLeft = '12px';
                cb.onchange = (e) => { f.selected = e.target.checked; updateCbAll(); };

                const nameSpan = document.createElement('span'); nameSpan.textContent = f.name;
                nameSpan.style.cssText = 'flex: 1; font-family: monospace; font-size: 13px; color: #3c4043; direction: ltr; text-align: left;';

                const statusSpan = document.createElement('span'); statusSpan.textContent = f.status;
                statusSpan.style.cssText = `font-size: 12px; font-weight: 500; margin-right: 12px; color: ${f.status.includes('✓') ? '#188038' : (f.status.includes('✗') ? '#d93025' : '#5f6368')};`;

                row.append(cb, nameSpan, statusSpan);
                listUI.appendChild(row);
            });
        }

        function updateCbAll() {
            const all = dlFileList.every(f => f.selected);
            const none = dlFileList.every(f => !f.selected);
            cbAll.checked = all; cbAll.indeterminate = !all && !none;
        }

        cbAll.onchange = (e) => { dlFileList.forEach(f => f.selected = e.target.checked); renderDownloadList(); };
        btnCancel.onclick = cancelDownload;

        renderDownloadList();

        btnStart.onclick = async () => {
            const selected = dlFileList.filter(f => f.selected);
            if (selected.length === 0 || isDownloading) return;

            isDownloading = true; isCancelled = false;
            btnStart.disabled = true; formatSelect.disabled = true; cbAll.disabled = true; cbZip.disabled = true;
            btnStart.textContent = 'מוריד...';

            const format = formatSelect.value;
            const useZip = cbZip.checked;
            const zipEntries = [];
            const enc = new TextEncoder();
            const cancelled = () => isCancelled || !dlOverlay.isConnected;

            for (let i = 0; i < selected.length; i++) {
                if (cancelled()) return;
                const f = selected[i];
                f.status = 'קורא...'; renderDownloadList();

                const alreadySelected = f.el.getAttribute('aria-selected') === 'true' || f.el.getAttribute('aria-current') === 'true';
                const before = alreadySelected ? null : readMonaco('');
                const beforeSig = before ? before.uri + '|' + before.value.length + '|' + before.value.slice(0, 64) : '';

                if (!alreadySelected) await activateFile(f, dlOverlay, cancelled);
                if (cancelled()) return;
                const result = await waitForContent(f.name, beforeSig, dlOverlay, cancelled);
                if (cancelled()) return;

                if (result && result.value != null) {
                    let dlName = f.name;
                    if (format === 'txt') dlName = dlName.replace(/\.(gs|html|json)$/i, '') + '.txt';
                    if (useZip) {
                        zipEntries.push({ name: dlName, bytes: enc.encode(result.value) });
                    } else {
                        downloadOne(dlName, result.value);
                    }
                    f.status = useZip ? 'נאסף ✓' : 'ירד ✓';
                } else {
                    f.status = 'שגיאה ✗';
                }
                renderDownloadList();
                await sleep(250);
                if (cancelled()) return;
            }

            if (useZip && zipEntries.length > 0 && !cancelled()) {
                const projRaw = (document.title || '').split(' - ')[0].trim();
                const projName = safe(projRaw || 'apps-script-project');
                downloadBlob(`${projName}.zip`, buildZip(zipEntries));
            }

            isDownloading = false;
            if (cancelled()) return;
            btnCancel.disabled = true; closeBtn.style.display = 'none';
            btnStart.textContent = 'הסתיים';
            setTimeout(() => { if (dlOverlay.isConnected) dlOverlay.remove(); }, 2000);
        };
    }

    // --- מעקב רציף ומיידי אחרי שינויי ניווט וקליקים ב-SPA ---
    window.addEventListener('popstate', () => setTimeout(createUI, 50));

    const origPushState = history.pushState;
    history.pushState = function() {
        origPushState.apply(this, arguments);
        setTimeout(createUI, 50);
    };

    const origReplaceState = history.replaceState;
    history.replaceState = function() {
        origReplaceState.apply(this, arguments);
        setTimeout(createUI, 50);
    };

    document.addEventListener('click', () => {
        setTimeout(createUI, 50);
        setTimeout(createUI, 300);
    }, { passive: true });

    setInterval(createUI, 400);

})();
