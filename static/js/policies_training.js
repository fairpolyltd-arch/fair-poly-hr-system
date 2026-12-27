// =====================================================================
// FAIR POLY LTD. — COMPLIANCE POLICIES (18), TRAINING MANUALS (16),
// ATTENDANCE, DESKTOP PHOTO EVIDENCE & AUTO SEAL/SIGNATURE MANAGER
// Effective Date: 01 January 2027 (C&A, H&M, Next, BSCI, SMETA, BLA 2006)
// =====================================================================

let ptOverviewData = null;
let ptActiveSubTab = 'policies';
let ptSelectedPolicyId = null;
let ptSelectedTrainingCode = null;
let ptEditingSession = null; // { id, module_code, ..., attendees: [], photos: [] }
let ptPickerFilterSec = '';
let ptPickerSearch = '';

function _ptEsc(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _ptToBnNum(s) {
    if (typeof toBnNum === 'function') return toBnNum(s);
    const m = {'0':'০','1':'১','2':'২','3':'৩','4':'৪','5':'৫','6':'৬','7':'৭','8':'৮','9':'৯'};
    return String(s == null ? '' : s).replace(/[0-9]/g, ch => m[ch] || ch);
}

function _ptIsoToBnDate(iso) {
    if (!iso) return '০১.০১.২০২৭';
    const parts = String(iso).split('-');
    if (parts.length === 3) {
        return `${_ptToBnNum(parts[2])}.${_ptToBnNum(parts[1])}.${_ptToBnNum(parts[0])}`;
    }
    return _ptToBnNum(iso);
}

function _ptCompressImageFile(file, maxW, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = (ev) => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                // Keep transparent PNGs as PNG for signatures/seals when maxW <= 600
                const isPngKeepAlpha = (file.type === 'image/png' && maxW <= 600);
                let w = img.width, h = img.height;
                if (w > maxW) {
                    h = Math.round((h * maxW) / w);
                    w = maxW;
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!isPngKeepAlpha) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, w, h);
                }
                ctx.drawImage(img, 0, 0, w, h);
                const out = isPngKeepAlpha
                    ? canvas.toDataURL('image/png')
                    : canvas.toDataURL('image/jpeg', quality || 0.82);
                resolve(out);
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });
}

async function loadPoliciesTrainingHub(forceReload) {
    const root = document.getElementById('ptHubContainer');
    if (!root) return;
    if (!ptOverviewData || forceReload) {
        if (!ptOverviewData) {
            root.innerHTML = '<div style="padding:36px; text-align:center; color:#0f766e; font-weight:700;">⏳ ফেয়ার পলি লিঃ-এর ১৮টি পলিসি, ১৬টি ট্রেনিং ম্যানুয়াল এবং সিল/সাইন ডাটা লোড হচ্ছে...</div>';
        }
        try {
            const res = await fetch('/api/compliance-pt/overview');
            const data = await res.json();
            if (!data.success) {
                root.innerHTML = '<div style="padding:24px; color:#dc2626;">ডাটা লোড করা যায়নি।</div>';
                return;
            }
            ptOverviewData = data;
        } catch (e) {
            console.error('loadPoliciesTrainingHub error:', e);
            root.innerHTML = '<div style="padding:24px; color:#dc2626;">সার্ভারের সাথে সংযোগ বিচ্ছিন্ন।</div>';
            return;
        }
    }
    renderPoliciesTrainingHub();
}

function switchPtSubTab(sub) {
    ptActiveSubTab = sub;
    renderPoliciesTrainingHub();
}

function renderPoliciesTrainingHub() {
    const root = document.getElementById('ptHubContainer');
    if (!root || !ptOverviewData) return;
    const st = ptOverviewData.stats || {};
    const ss = ptOverviewData.sign_seal || {};

    const tabBtn = (id, icon, label, badge, activeBg) => {
        const isAct = ptActiveSubTab === id;
        return `<button type="button" onclick="switchPtSubTab('${id}')" style="
            padding:9px 18px; border-radius:8px; font-weight:700; font-size:13px; cursor:pointer;
            display:inline-flex; align-items:center; gap:7px; transition:all 0.15s;
            ${isAct
                ? `background:${activeBg}; color:#ffffff; border:none; box-shadow:0 3px 10px rgba(15,23,42,0.18);`
                : `background:#f8fafc; color:#1e293b; border:1px solid #cbd5e1;`}
        ">${icon} <span>${label}</span> <span style="font-size:11px; padding:1px 7px; border-radius:99px; ${isAct ? 'background:rgba(255,255,255,0.22); color:#fff;' : 'background:#e2e8f0; color:#334155;'}">${badge}</span></button>`;
    };

    const sealBadge = st.has_seal
        ? '<span style="color:#86efac; font-weight:700;">✅ সিল সেট করা আছে</span>'
        : '<span style="color:#fde68a; font-weight:700;">⚠️ সিল আপলোড বাকি</span>';
    const signBadge = st.sign_count > 0
        ? `<span style="color:#86efac; font-weight:700;">✅ স্বাক্ষর: ${_ptToBnNum(st.sign_count)}/৩</span>`
        : '<span style="color:#fde68a; font-weight:700;">⚠️ স্বাক্ষর আপলোড বাকি</span>';

    let bodyHtml = '';
    if (ptActiveSubTab === 'policies') bodyHtml = _renderPtPoliciesView();
    else if (ptActiveSubTab === 'trainings') bodyHtml = _renderPtTrainingsView();
    else bodyHtml = _renderPtSignSealView();

    root.innerHTML = `
        <!-- EXECUTIVE HEADER BANNER -->
        <div style="background:linear-gradient(135deg, #0f172a 0%, #1e3a5f 55%, #0f766e 100%); color:#fff; border-radius:12px; padding:16px 20px; margin-bottom:14px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
                <div>
                    <h2 style="margin:0 0 4px 0; font-size:18px; font-weight:800; color:#fef3c7;">
                        📜 ফেয়ার পলি লিঃ — কমপ্লায়েন্স পলিসি ও ট্রেনিং ম্যানুয়াল সেন্টার (২০২৭)
                    </h2>
                    <p style="margin:0; font-size:12px; color:#cbd5e1; line-height:1.5;">
                        C&amp;A, H&amp;M (SIPP), Next CoP, amfori BSCI, SMETA 4-Pillar ও বাংলাদেশ শ্রম আইন অনুযায়ী | কার্যকর তারিখঃ <strong>০১ জানুয়ারী, ২০২৭</strong>
                    </p>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; background:rgba(255,255,255,0.1); border:1px solid rgba(255,255,255,0.2); border-radius:8px; padding:8px 12px; font-size:11.5px;">
                    <span>${sealBadge}</span>
                    <span style="opacity:0.4;">|</span>
                    <span>${signBadge}</span>
                    <span style="opacity:0.4;">|</span>
                    <span>📸 আপলোডকৃত ছবি: <strong>${_ptToBnNum(st.total_photos || 0)}টি</strong></span>
                </div>
            </div>
        </div>

        <!-- SUB-TAB NAVIGATION -->
        <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:16px; border-bottom:2px solid #e2e8f0; padding-bottom:12px;">
            ${tabBtn('policies', '📘', 'কমপ্লায়েন্স পলিসি (০১ জানুঃ ২০২৭)', `${_ptToBnNum(st.policy_count || 18)}টি`, '#1d4ed8')}
            ${tabBtn('trainings', '🎓', 'ট্রেনিং ম্যানুয়াল, হাজিরা ও ফটো আপলোড', `${_ptToBnNum(st.training_module_count || 16)} মডিউল`, '#0f766e')}
            ${tabBtn('sign_seal', '🔏', 'অটোমেটিক সিল ও স্বাক্ষর সেটআপ', ss.auto_apply_seal || ss.auto_apply_sign ? 'অটো চালু' : 'বন্ধ', '#7c3aed')}
        </div>

        <div id="ptActiveBody">${bodyHtml}</div>
    `;
}

// ---------------------------------------------------------------------
// VIEW 1: 18 COMPLIANCE POLICIES
// ---------------------------------------------------------------------

function _renderPtPoliciesView() {
    const policies = ptOverviewData.policies || [];
    const cats = [...new Set(policies.map(p => p.category))];
    const selCat = window._ptPolCatFilter || '';
    const q = (window._ptPolSearch || '').trim().toLowerCase();

    const filtered = policies.filter(p => {
        if (selCat && p.category !== selCat) return false;
        if (q && !(`${p.policy_code} ${p.title_bn} ${p.title_en} ${p.standards} ${p.category}`.toLowerCase().includes(q))) return false;
        return true;
    });

    const catOpts = cats.map(c => `<option value="${_ptEsc(c)}" ${selCat === c ? 'selected' : ''}>${_ptEsc(c)}</option>`).join('');

    const cardsHtml = filtered.map(p => `
        <div style="background:#ffffff; border:1px solid #cbd5e1; border-top:4px solid #1d4ed8; border-radius:10px; padding:13px 15px; display:flex; flex-direction:column; justify-content:space-between; gap:10px; box-shadow:0 1px 4px rgba(15,23,42,0.05);">
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px;">
                    <span style="background:#dbeafe; color:#1e40af; font-size:10.5px; font-weight:800; padding:2px 8px; border-radius:99px;">${_ptEsc(p.policy_code)}</span>
                    <span style="background:#f1f5f9; color:#475569; font-size:10px; font-weight:700; padding:2px 7px; border-radius:99px;">${_ptEsc(p.category)}</span>
                </div>
                <div style="font-size:13.5px; font-weight:800; color:#0f172a; line-height:1.35;">${_ptEsc(p.title_bn)}</div>
                <div style="font-size:11px; color:#475569; margin-top:2px;">${_ptEsc(p.title_en)}</div>
                <div style="font-size:10.5px; color:#0f766e; margin-top:6px; font-weight:600;">
                    📅 কার্যকর: ${_ptIsoToBnDate(p.effective_date)} &nbsp;|&nbsp; রিভিউ: ${_ptIsoToBnDate(p.review_date)} &nbsp;|&nbsp; v${_ptEsc(p.version)}
                </div>
                <div style="font-size:10px; color:#64748b; margin-top:4px; line-height:1.35;">
                    🏷️ ${_ptEsc(p.standards)}
                </div>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; border-top:1px solid #e2e8f0; padding-top:9px;">
                <button type="button" onclick="openPtPolicyModal(${p.id})" style="flex:1; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; border-radius:6px; padding:6px 8px; font-size:11.5px; font-weight:700; cursor:pointer;">👁️ দেখুন ও এডিট</button>
                <button type="button" onclick="printPtPolicies([${p.id}])" style="flex:1; background:#0f766e; color:#fff; border:none; border-radius:6px; padding:6px 8px; font-size:11.5px; font-weight:700; cursor:pointer;">🖨️ A4 প্রিন্ট</button>
            </div>
        </div>
    `).join('');

    return `
        <div style="display:flex; flex-wrap:wrap; gap:8px; justify-content:space-between; align-items:center; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:14px;">
            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; flex:1; min-width:260px;">
                <input type="text" value="${_ptEsc(window._ptPolSearch || '')}" placeholder="🔍 পলিসি কোড, নাম বা বায়ার খুঁজুন..." oninput="window._ptPolSearch=this.value; renderPoliciesTrainingHub();" style="padding:7px 11px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; width:230px; background:#fff;">
                <select onchange="window._ptPolCatFilter=this.value; renderPoliciesTrainingHub();" style="padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; background:#fff;">
                    <option value="">সকল ক্যাটাগরি (${_ptToBnNum(policies.length)})</option>
                    ${catOpts}
                </select>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
                <button type="button" onclick="openPtPolicyModal(null)" style="background:#059669; color:#fff; border:none; border-radius:6px; padding:7px 14px; font-size:12px; font-weight:700; cursor:pointer;">➕ নতুন পলিসি যোগ</button>
                <button type="button" onclick="printPtPolicies()" style="background:#1d4ed8; color:#fff; border:none; border-radius:6px; padding:7px 14px; font-size:12px; font-weight:700; cursor:pointer;">🖨️ সকল ${_ptToBnNum(filtered.length)}টি পলিসি একসাথে প্রিন্ট</button>
            </div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(310px, 1fr)); gap:12px;">
            ${cardsHtml || '<div style="padding:24px; color:#64748b;">কোনো পলিসি পাওয়া যায়নি।</div>'}
        </div>
    `;
}

function openPtPolicyModal(pid) {
    const isNew = !pid;
    const p = isNew ? {
        id: null,
        policy_code: `FPL/COMP/POL-${String((ptOverviewData.policies || []).length + 1).padStart(2, '0')}`,
        title_bn: '', title_en: '', category: 'Social Compliance',
        standards: 'C&A, H&M (SIPP), Next CoP, amfori BSCI, SMETA, BLA 2006',
        version: '1.0', effective_date: '2027-01-01', review_date: '2028-01-01',
        purpose_bn: '', scope_bn: 'কারখানার সকল সেকশন, স্থায়ী/অস্থায়ী/শিক্ষানবিশ কর্মী, সুপারভাইজার ও স্টাফ।',
        clauses_bn: '', reporting_bn: ''
    } : (ptOverviewData.policies || []).find(x => x.id === pid);
    if (!p) return;

    let modal = document.getElementById('ptDynamicModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'ptDynamicModal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.65); z-index:100500; display:flex; justify-content:center; align-items:center; padding:16px;';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };

    modal.innerHTML = `
        <div onclick="event.stopPropagation()" style="background:#fff; width:96%; max-width:860px; max-height:92vh; border-radius:12px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 25px 50px rgba(0,0,0,0.35);">
            <div style="background:#1e3a8a; color:#fff; padding:13px 18px; display:flex; justify-content:space-between; align-items:center;">
                <h3 style="margin:0; font-size:15.5px;">📘 ${isNew ? 'নতুন কমপ্লায়েন্স পলিসি তৈরি' : `${_ptEsc(p.policy_code)} — পলিসি দেখুন ও সম্পাদনা করুন`}</h3>
                <button type="button" onclick="document.getElementById('ptDynamicModal').style.display='none'" style="background:none; border:none; color:#fff; font-size:22px; cursor:pointer; line-height:1;">&times;</button>
            </div>
            <div style="padding:16px 20px; overflow-y:auto; flex:1;">
                <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-bottom:10px;">
                    <div><label style="font-size:11.5px; font-weight:700;">ডকুমেন্ট কোড</label><input id="ptPolCode" value="${_ptEsc(p.policy_code)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">কার্যকর তারিখ</label><input type="date" id="ptPolEff" value="${_ptEsc(p.effective_date || '2027-01-01')}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">পরবর্তী রিভিউ তারিখ</label><input type="date" id="ptPolRev" value="${_ptEsc(p.review_date || '2028-01-01')}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
                    <div><label style="font-size:11.5px; font-weight:700;">শিরোনাম (বাংলা)</label><input id="ptPolTitleBn" value="${_ptEsc(p.title_bn)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">Title (English)</label><input id="ptPolTitleEn" value="${_ptEsc(p.title_en)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                </div>
                <div style="display:grid; grid-template-columns:1fr 2fr 0.6fr; gap:10px; margin-bottom:10px;">
                    <div><label style="font-size:11.5px; font-weight:700;">ক্যাটাগরি</label><input id="ptPolCat" value="${_ptEsc(p.category)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">বায়ার ও আইনি মানদণ্ড</label><input id="ptPolStd" value="${_ptEsc(p.standards)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">ভার্সন</label><input id="ptPolVer" value="${_ptEsc(p.version || '1.0')}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
                </div>
                <div style="margin-bottom:9px;"><label style="font-size:11.5px; font-weight:700;">১. উদ্দেশ্য (Purpose)</label><textarea id="ptPolPurpose" rows="2" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;">${_ptEsc(p.purpose_bn)}</textarea></div>
                <div style="margin-bottom:9px;"><label style="font-size:11.5px; font-weight:700;">২. আওতা (Scope)</label><textarea id="ptPolScope" rows="2" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;">${_ptEsc(p.scope_bn)}</textarea></div>
                <div style="margin-bottom:9px;"><label style="font-size:11.5px; font-weight:700;">৩. নীতিমালার মূল ধারা (Policy Clauses — প্রতি লাইনে একটি ধারা)</label><textarea id="ptPolClauses" rows="6" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; line-height:1.5;">${_ptEsc(p.clauses_bn)}</textarea></div>
                <div style="margin-bottom:6px;"><label style="font-size:11.5px; font-weight:700;">৪. রিপোর্টিং ও বাস্তবায়ন (Reporting & Review)</label><textarea id="ptPolReport" rows="2" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;">${_ptEsc(p.reporting_bn)}</textarea></div>
            </div>
            <div style="background:#f8fafc; border-top:1px solid #e2e8f0; padding:11px 18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div>
                    ${!isNew ? `<button type="button" onclick="printPtPolicies([${p.id}])" style="background:#0f766e; color:#fff; border:none; border-radius:6px; padding:7px 14px; font-size:12.5px; font-weight:700; cursor:pointer;">🖨️ A4 প্রিন্ট (অটো সিল ও সাইনসহ)</button>` : ''}
                </div>
                <div style="display:flex; gap:8px;">
                    <button type="button" onclick="document.getElementById('ptDynamicModal').style.display='none'" style="background:#e2e8f0; color:#1e293b; border:none; border-radius:6px; padding:7px 14px; font-size:12.5px; font-weight:700; cursor:pointer;">বন্ধ করুন</button>
                    <button type="button" onclick="savePtPolicy(${p.id || 'null'})" style="background:#1d4ed8; color:#fff; border:none; border-radius:6px; padding:7px 16px; font-size:12.5px; font-weight:700; cursor:pointer;">💾 সংরক্ষণ করুন</button>
                </div>
            </div>
        </div>
    `;
}

async function savePtPolicy(pid) {
    const payload = {
        policy_code: document.getElementById('ptPolCode').value.trim(),
        effective_date: document.getElementById('ptPolEff').value.trim() || '2027-01-01',
        review_date: document.getElementById('ptPolRev').value.trim() || '2028-01-01',
        title_bn: document.getElementById('ptPolTitleBn').value.trim(),
        title_en: document.getElementById('ptPolTitleEn').value.trim(),
        category: document.getElementById('ptPolCat').value.trim(),
        standards: document.getElementById('ptPolStd').value.trim(),
        version: document.getElementById('ptPolVer').value.trim() || '1.0',
        purpose_bn: document.getElementById('ptPolPurpose').value.trim(),
        scope_bn: document.getElementById('ptPolScope').value.trim(),
        clauses_bn: document.getElementById('ptPolClauses').value.trim(),
        reporting_bn: document.getElementById('ptPolReport').value.trim(),
        status: 'Active'
    };
    if (!payload.title_bn) { alert('পলিসির শিরোনাম লিখুন।'); return; }
    const url = pid ? `/api/compliance-pt/policies/${pid}` : '/api/compliance-pt/policies';
    const method = pid ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload) });
    const data = await res.json();
    if (data.success) {
        document.getElementById('ptDynamicModal').style.display = 'none';
        await loadPoliciesTrainingHub(true);
        alert(data.message);
    } else {
        alert(data.message || 'সংরক্ষণ ব্যর্থ হয়েছে।');
    }
}

// ---------------------------------------------------------------------
// VIEW 2: 16 TRAINING MANUALS + SESSIONS + ATTENDANCE + DESKTOP PHOTOS
// ---------------------------------------------------------------------

function _renderPtTrainingsView() {
    const trainings = ptOverviewData.trainings || [];
    const sessions = ptOverviewData.sessions || [];

    if (!ptSelectedTrainingCode && trainings.length) {
        ptSelectedTrainingCode = trainings[0].module_code;
    }
    const activeMod = trainings.find(t => t.module_code === ptSelectedTrainingCode) || trainings[0];
    const modSessions = sessions.filter(s => s.module_code === activeMod?.module_code);

    const modListHtml = trainings.map(t => {
        const isAct = activeMod && t.module_code === activeMod.module_code;
        return `<button type="button" onclick="ptSelectedTrainingCode='${_ptEsc(t.module_code)}'; renderPoliciesTrainingHub();" style="
            width:100%; text-align:left; padding:9px 11px; border-radius:8px; cursor:pointer; margin-bottom:6px;
            ${isAct
                ? 'background:#0f766e; color:#fff; border:1px solid #0d9488; box-shadow:0 2px 6px rgba(15,118,110,0.25);'
                : 'background:#fff; color:#0f172a; border:1px solid #cbd5e1;'}
        ">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:2px;">
                <span style="font-size:10.5px; font-weight:800; ${isAct ? 'color:#fef08a;' : 'color:#0f766e;'}">${_ptEsc(t.module_code)}</span>
                <span style="font-size:10px; padding:1px 6px; border-radius:99px; ${isAct ? 'background:rgba(255,255,255,0.2); color:#fff;' : 'background:#f1f5f9; color:#475569;'}">
                    সেশন: ${_ptToBnNum(t.session_count)} | 📸 ${_ptToBnNum(t.photo_count)}
                </span>
            </div>
            <div style="font-size:12px; font-weight:700; line-height:1.3;">${_ptEsc(t.title_bn)}</div>
            <div style="font-size:10px; opacity:0.8; margin-top:2px;">${_ptEsc(t.frequency_bn)}</div>
        </button>`;
    }).join('');

    let detailHtml = '';
    if (activeMod) {
        const agendaRows = (activeMod.agenda || []).map((a, i) => `
            <tr>
                <td style="border:1px solid #cbd5e1; padding:5px; text-align:center;">${_ptToBnNum(i + 1)}</td>
                <td style="border:1px solid #cbd5e1; padding:5px; white-space:nowrap; font-weight:600;">${_ptEsc(a.time)}</td>
                <td style="border:1px solid #cbd5e1; padding:5px;">${_ptEsc(a.topic)}</td>
                <td style="border:1px solid #cbd5e1; padding:5px;">${_ptEsc(a.method)}</td>
            </tr>`).join('');

        const sessCards = modSessions.length ? modSessions.map(s => {
            const thumbs = (s.photos || []).slice(0, 4).map(ph =>
                `<img src="${ph.data_url}" title="${_ptEsc(ph.caption || '')}" style="width:68px; height:50px; object-fit:cover; border-radius:5px; border:1px solid #cbd5e1;">`
            ).join('');
            return `
            <div style="background:#f8fafc; border:1px solid #cbd5e1; border-left:4px solid #0f766e; border-radius:8px; padding:11px 13px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                    <div>
                        <div style="font-weight:800; font-size:13px; color:#0f172a;">
                            📋 সেশন: ${_ptEsc(s.session_no)} &nbsp;|&nbsp; 📅 ${_ptIsoToBnDate(s.session_date)} (${_ptEsc(s.session_time)})
                        </div>
                        <div style="font-size:11.5px; color:#475569; margin-top:2px;">
                            📍 স্থান: ${_ptEsc(s.venue)} &nbsp;|&nbsp; 👨‍🏫 প্রশিক্ষক: ${_ptEsc(s.trainer_name)} &nbsp;|&nbsp; 👥 উপস্থিতি: <strong>${_ptToBnNum((s.attendees || []).length)} জন</strong> &nbsp;|&nbsp; 📸 ছবি: <strong>${_ptToBnNum((s.photos || []).length)}টি</strong>
                        </div>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:6px;">
                        <button type="button" onclick="openPtSessionModal('${_ptEsc(activeMod.module_code)}', ${s.id})" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; border-radius:6px; padding:5px 10px; font-size:11.5px; font-weight:700; cursor:pointer;">✏️ হাজিরা ও ছবি এডিট</button>
                        <button type="button" onclick="printPtTrainingPackage('${_ptEsc(activeMod.module_code)}', ${s.id})" style="background:#0f766e; color:#fff; border:none; border-radius:6px; padding:5px 11px; font-size:11.5px; font-weight:700; cursor:pointer;">🖨️ পূর্ণ প্যাকেজ প্রিন্ট</button>
                        <button type="button" onclick="deletePtSession(${s.id})" style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; border-radius:6px; padding:5px 9px; font-size:11.5px; font-weight:700; cursor:pointer;">🗑️</button>
                    </div>
                </div>
                ${thumbs ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">${thumbs}</div>` : ''}
            </div>`;
        }).join('') : `
            <div style="background:#fffbeb; border:1px dashed #f59e0b; border-radius:8px; padding:16px; text-align:center; color:#92400e; font-size:12.5px;">
                এই মডিউলে এখনো কোনো ট্রেনিং সেশন বা ছবি আপলোড করা হয়নি।<br>
                উপরের <strong>"➕ নতুন সেশন, হাজিরা ও ছবি আপলোড"</strong> বাটনে ক্লিক করে তারিখ, কর্মী হাজিরা ও ডেস্কটপ থেকে ছবি যুক্ত করুন!
            </div>`;

        detailHtml = `
            <div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:16px 18px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; border-bottom:2px solid #e2e8f0; padding-bottom:12px; margin-bottom:14px;">
                    <div>
                        <span style="background:#ccfbf1; color:#0f766e; font-size:11px; font-weight:800; padding:2px 9px; border-radius:99px;">${_ptEsc(activeMod.module_code)}</span>
                        <span style="font-size:11px; color:#64748b; margin-left:8px;">কার্যকর: ${_ptIsoToBnDate(activeMod.effective_date)} | সময়কাল: ${_ptEsc(activeMod.duration_bn)}</span>
                        <h3 style="margin:5px 0 2px 0; font-size:16px; color:#0f172a;">${_ptEsc(activeMod.title_bn)}</h3>
                        <div style="font-size:12px; color:#475569;">${_ptEsc(activeMod.title_en)}</div>
                        <div style="font-size:11px; color:#0369a1; margin-top:4px;">👥 কাদের জন্য: <strong>${_ptEsc(activeMod.target_group)}</strong> &nbsp;|&nbsp; 🏷️ ${_ptEsc(activeMod.standards)}</div>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:7px;">
                        <button type="button" onclick="openPtSessionModal('${_ptEsc(activeMod.module_code)}', null)" style="background:#059669; color:#fff; border:none; border-radius:6px; padding:8px 14px; font-size:12px; font-weight:700; cursor:pointer;">➕ নতুন সেশন, হাজিরা ও ছবি আপলোড</button>
                        <button type="button" onclick="openPtManualEditModal(${activeMod.id})" style="background:#f1f5f9; color:#1e293b; border:1px solid #cbd5e1; border-radius:6px; padding:8px 12px; font-size:12px; font-weight:700; cursor:pointer;">✏️ ম্যানুয়াল এডিট</button>
                        <button type="button" onclick="printPtTrainingPackage('${_ptEsc(activeMod.module_code)}', null)" style="background:#1d4ed8; color:#fff; border:none; border-radius:6px; padding:8px 13px; font-size:12px; font-weight:700; cursor:pointer;">🖨️ ম্যানুয়াল ও খালি হাজিরা প্রিন্ট</button>
                    </div>
                </div>

                <!-- SAVED SESSIONS, ATTENDANCE & PHOTOS -->
                <div style="margin-bottom:18px;">
                    <h4 style="margin:0 0 8px 0; font-size:13.5px; color:#0f766e;">📸 সম্পন্নকৃত ট্রেনিং সেশন, হাজিরা ও ফটো এভিডেন্স (${_ptToBnNum(modSessions.length)}টি সেশন)</h4>
                    ${sessCards}
                </div>

                <!-- TRAINING MANUAL PREVIEW -->
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:13px 15px;">
                    <h4 style="margin:0 0 8px 0; font-size:13.5px; color:#0f172a;">📖 ট্রেনিং ম্যানুয়াল (Training Manual Content)</h4>
                    <p style="margin:0 0 10px 0; font-size:12.5px; color:#334155;"><strong>উদ্দেশ্য:</strong> ${_ptEsc(activeMod.objectives_bn)}</p>
                    <table style="width:100%; border-collapse:collapse; font-size:11.5px; background:#fff; margin-bottom:10px;">
                        <thead><tr style="background:#1e293b; color:#fff;">
                            <th style="border:1px solid #334155; padding:5px; width:40px;">ক্রম</th>
                            <th style="border:1px solid #334155; padding:5px; width:105px;">সময়</th>
                            <th style="border:1px solid #334155; padding:5px; text-align:left;">আলোচ্য বিষয়</th>
                            <th style="border:1px solid #334155; padding:5px; width:140px;">পদ্ধতি</th>
                        </tr></thead>
                        <tbody>${agendaRows}</tbody>
                    </table>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
                        <div style="background:#fff; border:1px solid #cbd5e1; border-radius:6px; padding:9px 11px;">
                            <strong style="color:#0f766e;">মূল করণীয় (Key Takeaways):</strong>
                            <div style="white-space:pre-line; margin-top:4px; color:#334155; line-height:1.5;">${_ptEsc(activeMod.key_points_bn)}</div>
                        </div>
                        <div style="background:#fff; border:1px solid #cbd5e1; border-radius:6px; padding:9px 11px;">
                            <strong style="color:#7c3aed;">মূল্যায়ন প্রশ্নাবলি (Post-Test):</strong>
                            <div style="white-space:pre-line; margin-top:4px; color:#334155; line-height:1.5;">${_ptEsc(activeMod.eval_questions_bn)}</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    return `
        <div style="display:grid; grid-template-columns:300px 1fr; gap:14px; align-items:start;">
            <div style="max-height:78vh; overflow-y:auto; padding-right:4px;">
                <div style="font-size:12px; font-weight:800; color:#475569; margin-bottom:8px;">১৬টি ট্রেনিং মডিউল (ক্লিক করুন)</div>
                ${modListHtml}
            </div>
            <div>${detailHtml}</div>
        </div>
    `;
}

// ---------------------------------------------------------------------
// SESSION EDITOR MODAL: ATTENDANCE PICKER + DESKTOP PHOTO UPLOADER
// ---------------------------------------------------------------------

function openPtSessionModal(moduleCode, sessionId) {
    const mod = (ptOverviewData.trainings || []).find(t => t.module_code === moduleCode);
    if (!mod) return;
    const ss = ptOverviewData.sign_seal || {};
    let existing = sessionId ? (ptOverviewData.sessions || []).find(s => s.id === sessionId) : null;

    ptEditingSession = existing ? JSON.parse(JSON.stringify(existing)) : {
        id: null,
        module_code: moduleCode,
        session_no: '',
        session_date: ss.effective_date_default || '2027-01-01',
        session_time: '10:00 AM - 11:00 AM',
        venue: 'ফ্যাক্টরি ট্রেনিং রুম / ফ্লোর',
        trainer_name: ss.prepared_name || 'মোঃ হারুন অর রশিদ',
        trainer_title: ss.prepared_title || 'ব্যবস্থাপক (এইচ.আর ও কমপ্লায়েন্স)',
        remarks: '',
        attendees: [],
        photos: []
    };
    ptPickerFilterSec = '';
    ptPickerSearch = '';

    let modal = document.getElementById('ptDynamicModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'ptDynamicModal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.65); z-index:100500; display:flex; justify-content:center; align-items:center; padding:14px;';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
    _renderPtSessionModalInner(mod);
}

function _renderPtSessionModalInner(mod) {
    const modal = document.getElementById('ptDynamicModal');
    const s = ptEditingSession;
    if (!modal || !s) return;

    const emps = ptOverviewData.employees || [];
    const secs = [...new Set(emps.map(e => (e.section_en || '').trim()).filter(Boolean))];
    const selectedMap = new Map((s.attendees || []).map(a => [String(a.emp_id_en), a]));

    const filteredEmps = emps.filter(e => {
        if (ptPickerFilterSec === '__FEMALE__') {
            if (!String(e.gender || '').includes('মহিলা')) return false;
        } else if (ptPickerFilterSec && (e.section_en || '').trim() !== ptPickerFilterSec) {
            return false;
        }
        if (ptPickerSearch) {
            const hay = `${e.emp_id_en} ${e.name_bn} ${e.name_en} ${e.section_en} ${e.designation_en}`.toLowerCase();
            if (!hay.includes(ptPickerSearch.toLowerCase())) return false;
        }
        return true;
    });

    const empChecksHtml = filteredEmps.map(e => {
        const cid = String(e.emp_id_en);
        const isChk = selectedMap.has(cid);
        return `<label style="display:flex; align-items:center; gap:7px; padding:5px 8px; border-bottom:1px solid #f1f5f9; font-size:11.5px; cursor:pointer; background:${isChk ? '#ecfdf5' : '#fff'};">
            <input type="checkbox" ${isChk ? 'checked' : ''} onchange="togglePtAttendee('${_ptEsc(cid)}', this.checked)">
            <strong style="color:#1e3a8a; min-width:38px;">${_ptEsc(cid)}</strong>
            <span style="flex:1; color:#0f172a; font-weight:600;">${_ptEsc(e.name_bn || e.name_en)}</span>
            <span style="font-size:10.5px; color:#64748b;">${_ptEsc(e.section_en)} • ${_ptEsc(e.designation_en)}</span>
        </label>`;
    }).join('');

    const photosHtml = (s.photos || []).map((ph, idx) => `
        <div style="border:1px solid #cbd5e1; border-radius:8px; overflow:hidden; background:#fff;">
            <div style="position:relative; height:125px; background:#0f172a;">
                <img src="${ph.data_url}" style="width:100%; height:100%; object-fit:cover;">
                <button type="button" onclick="removePtSessionPhoto(${idx})" style="position:absolute; top:5px; right:5px; background:rgba(185,28,28,0.9); color:#fff; border:none; border-radius:50%; width:24px; height:24px; font-weight:800; cursor:pointer;">×</button>
            </div>
            <div style="padding:6px;">
                <input type="text" value="${_ptEsc(ph.caption || '')}" placeholder="ছবির ক্যাপশন লিখুন..." oninput="ptEditingSession.photos[${idx}].caption=this.value" style="width:100%; padding:4px 6px; border:1px solid #cbd5e1; border-radius:4px; font-size:11px;">
            </div>
        </div>
    `).join('');

    const secButtons = [
        `<button type="button" onclick="ptPickerFilterSec=''; _refreshPtSessionModal();" style="padding:3px 8px; border-radius:99px; font-size:11px; cursor:pointer; border:1px solid #cbd5e1; background:${ptPickerFilterSec === '' ? '#0f766e; color:#fff;' : '#fff; color:#334155;'}">সকল (${emps.length})</button>`,
        ...secs.map(sc => `<button type="button" onclick="ptPickerFilterSec='${_ptEsc(sc)}'; _refreshPtSessionModal();" style="padding:3px 8px; border-radius:99px; font-size:11px; cursor:pointer; border:1px solid #cbd5e1; background:${ptPickerFilterSec === sc ? '#0f766e; color:#fff;' : '#fff; color:#334155;'}">${_ptEsc(sc)}</button>`),
        `<button type="button" onclick="ptPickerFilterSec='__FEMALE__'; _refreshPtSessionModal();" style="padding:3px 8px; border-radius:99px; font-size:11px; cursor:pointer; border:1px solid #f472b6; background:${ptPickerFilterSec === '__FEMALE__' ? '#db2777; color:#fff;' : '#fdf2f8; color:#be185d;'}">মহিলা কর্মী</button>`
    ].join('');

    modal.innerHTML = `
        <div onclick="event.stopPropagation()" style="background:#fff; width:96%; max-width:960px; max-height:94vh; border-radius:12px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 25px 50px rgba(0,0,0,0.38);">
            <div style="background:#0f766e; color:#fff; padding:13px 18px; display:flex; justify-content:space-between; align-items:center;">
                <h3 style="margin:0; font-size:15.5px;">🎓 ${_ptEsc(mod.module_code)} — ট্রেনিং সেশন, হাজিরা ও ডেস্কটপ ফটো আপলোড</h3>
                <button type="button" onclick="document.getElementById('ptDynamicModal').style.display='none'" style="background:none; border:none; color:#fff; font-size:22px; cursor:pointer; line-height:1;">&times;</button>
            </div>

            <div style="padding:15px 18px; overflow-y:auto; flex:1;">
                <!-- Session Info Row -->
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:9px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:11px; margin-bottom:14px;">
                    <div><label style="font-size:11px; font-weight:700;">সেশন তারিখ</label><input type="date" value="${_ptEsc(s.session_date)}" onchange="ptEditingSession.session_date=this.value" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px;"></div>
                    <div><label style="font-size:11px; font-weight:700;">সময়</label><input type="text" value="${_ptEsc(s.session_time)}" oninput="ptEditingSession.session_time=this.value" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px;"></div>
                    <div><label style="font-size:11px; font-weight:700;">স্থান (Venue)</label><input type="text" value="${_ptEsc(s.venue)}" oninput="ptEditingSession.venue=this.value" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px;"></div>
                    <div><label style="font-size:11px; font-weight:700;">প্রশিক্ষকের নাম</label><input type="text" value="${_ptEsc(s.trainer_name)}" oninput="ptEditingSession.trainer_name=this.value" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px;"></div>
                    <div><label style="font-size:11px; font-weight:700;">প্রশিক্ষকের পদবী</label><input type="text" value="${_ptEsc(s.trainer_title)}" oninput="ptEditingSession.trainer_title=this.value" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px;"></div>
                </div>

                <!-- Two Column Body: Left = Attendance Picker, Right = Desktop Photo Uploader -->
                <div style="display:grid; grid-template-columns:1.15fr 1fr; gap:14px;">
                    <!-- Attendance Picker -->
                    <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px; display:flex; flex-direction:column;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
                            <strong style="font-size:13px; color:#0f172a;">👥 কর্মী হাজিরা নির্বাচন (নির্বাচিত: <span style="color:#059669;">${_ptToBnNum((s.attendees || []).length)} জন</span>)</strong>
                            <div style="display:flex; gap:5px;">
                                <button type="button" onclick="selectAllFilteredPtAttendees(true)" style="background:#dcfce7; color:#166534; border:1px solid #86efac; border-radius:5px; padding:3px 8px; font-size:11px; font-weight:700; cursor:pointer;">✓ সব টিক</button>
                                <button type="button" onclick="selectAllFilteredPtAttendees(false)" style="background:#fee2e2; color:#991b1b; border:1px solid #fca5a5; border-radius:5px; padding:3px 8px; font-size:11px; font-weight:700; cursor:pointer;">✕ বাদ</button>
                            </div>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:7px;">${secButtons}</div>
                        <input type="text" value="${_ptEsc(ptPickerSearch)}" placeholder="🔍 আইডি বা নাম দিয়ে খুঁজুন..." oninput="ptPickerSearch=this.value; _refreshPtSessionModal();" style="width:100%; padding:6px 9px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px; margin-bottom:7px;">
                        <div style="max-height:260px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:6px;">
                            ${empChecksHtml || '<div style="padding:14px; text-align:center; color:#64748b; font-size:12px;">কোনো কর্মী নেই</div>'}
                        </div>
                    </div>

                    <!-- Desktop Photo Evidence Uploader -->
                    <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px; background:#f8fafc;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <strong style="font-size:13px; color:#0f172a;">📸 ট্রেনিং ছবি আপলোড (ডেস্কটপ থেকে)</strong>
                            <span style="font-size:11px; color:#0f766e; font-weight:700;">${_ptToBnNum((s.photos || []).length)} / ৬টি ছবি</span>
                        </div>
                        <label style="display:block; border:2px dashed #0d9488; background:#f0fdfa; border-radius:8px; padding:14px 10px; text-align:center; cursor:pointer; margin-bottom:10px;">
                            <input type="file" accept="image/*" multiple onchange="handlePtDesktopPhotoUpload(this)" style="display:none;">
                            <div style="font-size:22px;">📷</div>
                            <div style="font-size:12.5px; font-weight:700; color:#0f766e;">এখানে ক্লিক করে ডেস্কটপ থেকে ছবি আপলোড করুন</div>
                            <div style="font-size:10.5px; color:#475569; margin-top:2px;">JPG / PNG — একসাথে একাধিক ছবি বেছে নিতে পারবেন (অটো রিসাইজ হয়ে A4 প্রিন্টে বসবে)</div>
                        </label>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; max-height:240px; overflow-y:auto;">
                            ${photosHtml || '<div style="grid-column:span 2; text-align:center; color:#64748b; font-size:11.5px; padding:18px;">এখনো কোনো ছবি যুক্ত করা হয়নি।</div>'}
                        </div>
                    </div>
                </div>
            </div>

            <div style="background:#f8fafc; border-top:1px solid #e2e8f0; padding:11px 18px; display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" onclick="document.getElementById('ptDynamicModal').style.display='none'" style="background:#e2e8f0; color:#1e293b; border:none; border-radius:6px; padding:8px 15px; font-size:12.5px; font-weight:700; cursor:pointer;">বাতিল</button>
                <button type="button" onclick="savePtSession()" style="background:#059669; color:#fff; border:none; border-radius:6px; padding:8px 18px; font-size:12.5px; font-weight:700; cursor:pointer;">💾 সেশন, হাজিরা ও ছবি সংরক্ষণ করুন</button>
            </div>
        </div>
    `;
}

function _refreshPtSessionModal() {
    if (!ptEditingSession) return;
    const mod = (ptOverviewData.trainings || []).find(t => t.module_code === ptEditingSession.module_code);
    if (mod) _renderPtSessionModalInner(mod);
}

function togglePtAttendee(empIdEn, checked) {
    if (!ptEditingSession) return;
    const cid = String(empIdEn);
    if (checked) {
        if (!ptEditingSession.attendees.some(a => String(a.emp_id_en) === cid)) {
            const emp = (ptOverviewData.employees || []).find(e => String(e.emp_id_en) === cid);
            if (emp) {
                ptEditingSession.attendees.push({
                    emp_id_en: cid,
                    name_bn: emp.name_bn || emp.name_en || '',
                    name_en: emp.name_en || emp.name_bn || '',
                    designation: emp.designation_en || emp.designation_bn || '',
                    section: emp.section_en || emp.section_bn || '',
                    eval_result: 'Pass'
                });
            }
        }
    } else {
        ptEditingSession.attendees = ptEditingSession.attendees.filter(a => String(a.emp_id_en) !== cid);
    }
    _refreshPtSessionModal();
}

function selectAllFilteredPtAttendees(checkAll) {
    if (!ptEditingSession) return;
    const emps = (ptOverviewData.employees || []).filter(e => {
        if (ptPickerFilterSec === '__FEMALE__') return String(e.gender || '').includes('মহিলা');
        if (ptPickerFilterSec && (e.section_en || '').trim() !== ptPickerFilterSec) return false;
        if (ptPickerSearch) {
            const hay = `${e.emp_id_en} ${e.name_bn} ${e.name_en} ${e.section_en} ${e.designation_en}`.toLowerCase();
            if (!hay.includes(ptPickerSearch.toLowerCase())) return false;
        }
        return true;
    });
    if (checkAll) {
        const existing = new Set(ptEditingSession.attendees.map(a => String(a.emp_id_en)));
        emps.forEach(emp => {
            const cid = String(emp.emp_id_en);
            if (!existing.has(cid)) {
                ptEditingSession.attendees.push({
                    emp_id_en: cid,
                    name_bn: emp.name_bn || emp.name_en || '',
                    name_en: emp.name_en || emp.name_bn || '',
                    designation: emp.designation_en || emp.designation_bn || '',
                    section: emp.section_en || emp.section_bn || '',
                    eval_result: 'Pass'
                });
            }
        });
    } else {
        const rmSet = new Set(emps.map(e => String(e.emp_id_en)));
        ptEditingSession.attendees = ptEditingSession.attendees.filter(a => !rmSet.has(String(a.emp_id_en)));
    }
    _refreshPtSessionModal();
}

async function handlePtDesktopPhotoUpload(inputEl) {
    if (!inputEl.files || !inputEl.files.length || !ptEditingSession) return;
    const files = Array.from(inputEl.files);
    for (const file of files) {
        if ((ptEditingSession.photos || []).length >= 6) {
            alert('প্রতি সেশনে সর্বোচ্চ ৬টি ছবি যুক্ত করা যাবে।');
            break;
        }
        try {
            const dataUrl = await _ptCompressImageFile(file, 1000, 0.82);
            ptEditingSession.photos.push({
                id: 'ph_' + Date.now() + '_' + Math.floor(Math.random() * 999),
                caption: `ট্রেনিং ফটো — ${_ptIsoToBnDate(ptEditingSession.session_date)}`,
                data_url: dataUrl
            });
        } catch (e) {
            console.error('Photo read error:', e);
        }
    }
    inputEl.value = '';
    _refreshPtSessionModal();
}

function removePtSessionPhoto(idx) {
    if (!ptEditingSession) return;
    ptEditingSession.photos.splice(idx, 1);
    _refreshPtSessionModal();
}

async function savePtSession() {
    if (!ptEditingSession) return;
    const res = await fetch('/api/compliance-pt/sessions', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(ptEditingSession)
    });
    const data = await res.json();
    if (data.success) {
        document.getElementById('ptDynamicModal').style.display = 'none';
        await loadPoliciesTrainingHub(true);
        alert(data.message);
    } else {
        alert(data.message || 'সেশন সংরক্ষণ ব্যর্থ হয়েছে।');
    }
}

async function deletePtSession(sid) {
    if (!confirm('আপনি কি এই ট্রেনিং সেশন ও এর ছবিসমূহ মুছে ফেলতে চান?')) return;
    const res = await fetch(`/api/compliance-pt/sessions/${sid}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
        await loadPoliciesTrainingHub(true);
    }
}

function openPtManualEditModal(tid) {
    const t = (ptOverviewData.trainings || []).find(x => x.id === tid);
    if (!t) return;
    let modal = document.getElementById('ptDynamicModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'ptDynamicModal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.65); z-index:100500; display:flex; justify-content:center; align-items:center; padding:14px;';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };

    modal.innerHTML = `
        <div onclick="event.stopPropagation()" style="background:#fff; width:95%; max-width:820px; max-height:90vh; border-radius:12px; overflow:hidden; display:flex; flex-direction:column;">
            <div style="background:#0f172a; color:#fff; padding:13px 18px; display:flex; justify-content:space-between; align-items:center;">
                <h3 style="margin:0; font-size:15px;">✏️ ট্রেনিং ম্যানুয়াল সম্পাদনা — ${_ptEsc(t.module_code)}</h3>
                <button type="button" onclick="document.getElementById('ptDynamicModal').style.display='none'" style="background:none; border:none; color:#fff; font-size:22px; cursor:pointer;">&times;</button>
            </div>
            <div style="padding:16px 18px; overflow-y:auto; flex:1;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
                    <div><label style="font-size:11.5px; font-weight:700;">শিরোনাম (বাংলা)</label><input id="ptTrnTitleBn" value="${_ptEsc(t.title_bn)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">Title (English)</label><input id="ptTrnTitleEn" value="${_ptEsc(t.title_en)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>
                </div>
                <div style="display:grid; grid-template-columns:1.5fr 1fr 0.7fr 0.9fr; gap:10px; margin-bottom:10px;">
                    <div><label style="font-size:11.5px; font-weight:700;">কাদের জন্য</label><input id="ptTrnTarget" value="${_ptEsc(t.target_group)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">রিফ্রেশার সময়কাল</label><input id="ptTrnFreq" value="${_ptEsc(t.frequency_bn)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">সময়কাল</label><input id="ptTrnDur" value="${_ptEsc(t.duration_bn)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>
                    <div><label style="font-size:11.5px; font-weight:700;">কার্যকর তারিখ</label><input type="date" id="ptTrnEff" value="${_ptEsc(t.effective_date || '2027-01-01')}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>
                </div>
                <div style="margin-bottom:9px;"><label style="font-size:11.5px; font-weight:700;">বায়ার ও আইনি সূত্র</label><input id="ptTrnStd" value="${_ptEsc(t.standards)}" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;"></div>
                <div style="margin-bottom:9px;"><label style="font-size:11.5px; font-weight:700;">প্রশিক্ষণের উদ্দেশ্য</label><textarea id="ptTrnObj" rows="2" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">${_ptEsc(t.objectives_bn)}</textarea></div>
                <div style="margin-bottom:9px;"><label style="font-size:11.5px; font-weight:700;">মূল করণীয় (Key Takeaways)</label><textarea id="ptTrnKey" rows="4" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">${_ptEsc(t.key_points_bn)}</textarea></div>
                <div><label style="font-size:11.5px; font-weight:700;">মূল্যায়ন প্রশ্নাবলি (Post-Test)</label><textarea id="ptTrnEval" rows="4" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">${_ptEsc(t.eval_questions_bn)}</textarea></div>
            </div>
            <div style="background:#f8fafc; border-top:1px solid #e2e8f0; padding:11px 18px; display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" onclick="document.getElementById('ptDynamicModal').style.display='none'" style="background:#e2e8f0; color:#1e293b; border:none; border-radius:6px; padding:7px 14px; font-weight:700; cursor:pointer;">বাতিল</button>
                <button type="button" onclick="savePtManualEdit(${t.id})" style="background:#0f766e; color:#fff; border:none; border-radius:6px; padding:7px 16px; font-weight:700; cursor:pointer;">💾 ম্যানুয়াল আপডেট করুন</button>
            </div>
        </div>
    `;
}

async function savePtManualEdit(tid) {
    const t = (ptOverviewData.trainings || []).find(x => x.id === tid);
    const payload = {
        title_bn: document.getElementById('ptTrnTitleBn').value.trim(),
        title_en: document.getElementById('ptTrnTitleEn').value.trim(),
        target_group: document.getElementById('ptTrnTarget').value.trim(),
        frequency_bn: document.getElementById('ptTrnFreq').value.trim(),
        duration_bn: document.getElementById('ptTrnDur').value.trim(),
        effective_date: document.getElementById('ptTrnEff').value.trim() || '2027-01-01',
        standards: document.getElementById('ptTrnStd').value.trim(),
        objectives_bn: document.getElementById('ptTrnObj').value.trim(),
        agenda: t ? t.agenda : [],
        key_points_bn: document.getElementById('ptTrnKey').value.trim(),
        eval_questions_bn: document.getElementById('ptTrnEval').value.trim()
    };
    const res = await fetch(`/api/compliance-pt/trainings/${tid}`, {
        method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
        document.getElementById('ptDynamicModal').style.display = 'none';
        await loadPoliciesTrainingHub(true);
        alert(data.message);
    }
}

// ---------------------------------------------------------------------
// VIEW 3: GLOBAL AUTO SEAL & SIGNATURE CENTER
// ---------------------------------------------------------------------

function _renderPtSignSealView() {
    const ss = ptOverviewData.sign_seal || {};

    const card = (key, heading, badgeColor, nameKey, titleKey, imgKey, isSeal) => {
        const imgVal = ss[imgKey] || '';
        return `
        <div style="background:#fff; border:1px solid #cbd5e1; border-top:4px solid ${badgeColor}; border-radius:10px; padding:14px;">
            <h4 style="margin:0 0 10px 0; font-size:13.5px; color:#0f172a;">${heading}</h4>
            ${!isSeal ? `
            <div style="margin-bottom:8px;"><label style="font-size:11px; font-weight:700; color:#475569;">নাম (Name)</label>
                <input type="text" id="ss_${nameKey}" value="${_ptEsc(ss[nameKey] || '')}" style="width:100%; padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
            <div style="margin-bottom:10px;"><label style="font-size:11px; font-weight:700; color:#475569;">পদবী (Designation)</label>
                <input type="text" id="ss_${titleKey}" value="${_ptEsc(ss[titleKey] || '')}" style="width:100%; padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;"></div>
            ` : `<p style="font-size:11.5px; color:#475569; margin:0 0 10px 0;">স্বচ্ছ PNG বা সাদা ব্যাকগ্রাউন্ডের JPG কোম্পানির গোল/চারকোনা সিল আপলোড করুন।</p>`}
            <div style="height:105px; border:1.5px dashed #94a3b8; border-radius:8px; background:#f8fafc; display:flex; align-items:center; justify-content:center; margin-bottom:10px; overflow:hidden;">
                ${imgVal
                    ? `<img id="preview_${imgKey}" src="${imgVal}" style="max-height:92px; max-width:92%; object-fit:contain;">`
                    : `<span id="preview_${imgKey}" style="font-size:11.5px; color:#94a3b8;">${isSeal ? 'কোনো সিল আপলোড করা হয়নি' : 'কোনো স্বাক্ষর আপলোড করা হয়নি'}</span>`}
            </div>
            <div style="display:flex; gap:6px;">
                <label style="flex:1; text-align:center; background:${badgeColor}; color:#fff; border-radius:6px; padding:7px 10px; font-size:12px; font-weight:700; cursor:pointer;">
                    📤 ${isSeal ? 'সিল আপলোড' : 'স্বাক্ষর আপলোড'}
                    <input type="file" accept="image/*" onchange="handlePtSignSealUpload('${imgKey}', this)" style="display:none;">
                </label>
                ${imgVal ? `<button type="button" onclick="clearPtSignSealImg('${imgKey}')" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; border-radius:6px; padding:7px 10px; font-size:12px; font-weight:700; cursor:pointer;">মুছুন</button>` : ''}
            </div>
        </div>`;
    };

    return `
        <div style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:10px; padding:13px 16px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div style="font-size:12.5px; color:#4c1d95; line-height:1.5;">
                <strong>⚡ গ্লোবাল অটো সিল ও সাইন আপডেট:</strong> এখানে সিল বা স্বাক্ষর আপলোড/পরিবর্তন করে সেভ করলে সাথে সাথে <strong>সকল ১৮টি কমপ্লায়েন্স পলিসি</strong> ও <strong>১৬টি ট্রেনিং ম্যানুয়াল/হাজিরায়</strong> অটোমেটিক আপডেট হয়ে যাবে!
            </div>
            <div style="display:flex; gap:14px; align-items:center; flex-wrap:wrap;">
                <label style="display:flex; align-items:center; gap:6px; font-size:12.5px; font-weight:700; color:#1e293b; cursor:pointer;">
                    <input type="checkbox" id="ss_auto_apply_sign" ${ss.auto_apply_sign ? 'checked' : ''}> অটো স্বাক্ষর চালু
                </label>
                <label style="display:flex; align-items:center; gap:6px; font-size:12.5px; font-weight:700; color:#1e293b; cursor:pointer;">
                    <input type="checkbox" id="ss_auto_apply_seal" ${ss.auto_apply_seal ? 'checked' : ''}> অটো সিল চালু
                </label>
                <button type="button" onclick="savePtSignSealConfig()" style="background:#7c3aed; color:#fff; border:none; border-radius:7px; padding:8px 18px; font-size:13px; font-weight:800; cursor:pointer;">💾 সংরক্ষণ ও সকল ডকুমেন্টে আপডেট করুন</button>
            </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px;">
            ${card('prepared', '১. প্রস্তুতকারক (Prepared By — HR)', '#0f766e', 'prepared_name', 'prepared_title', 'prepared_sign_data', false)}
            ${card('checked', '২. যাচাইকারী (Checked By — GM)', '#1d4ed8', 'checked_name', 'checked_title', 'checked_sign_data', false)}
            ${card('approved', '৩. অনুমোদনকারী (Approved By — MD)', '#b45309', 'approved_name', 'approved_title', 'approved_sign_data', false)}
            ${card('seal', '৪. কোম্পানির অফিসিয়াল সিল (Official Seal)', '#7c3aed', '', '', 'company_seal_data', true)}
        </div>
    `;
}

async function handlePtSignSealUpload(imgKey, inputEl) {
    if (!inputEl.files || !inputEl.files[0]) return;
    try {
        const dataUrl = await _ptCompressImageFile(inputEl.files[0], 500, 0.9);
        ptOverviewData.sign_seal[imgKey] = dataUrl;
        renderPoliciesTrainingHub();
    } catch (e) {
        alert('ছবি পড়া যায়নি।');
    }
}

function clearPtSignSealImg(imgKey) {
    ptOverviewData.sign_seal[imgKey] = '';
    renderPoliciesTrainingHub();
}

async function savePtSignSealConfig() {
    const ss = ptOverviewData.sign_seal || {};
    const payload = {
        prepared_name: document.getElementById('ss_prepared_name')?.value || ss.prepared_name || '',
        prepared_title: document.getElementById('ss_prepared_title')?.value || ss.prepared_title || '',
        prepared_sign_data: ss.prepared_sign_data || '',
        checked_name: document.getElementById('ss_checked_name')?.value || ss.checked_name || '',
        checked_title: document.getElementById('ss_checked_title')?.value || ss.checked_title || '',
        checked_sign_data: ss.checked_sign_data || '',
        approved_name: document.getElementById('ss_approved_name')?.value || ss.approved_name || '',
        approved_title: document.getElementById('ss_approved_title')?.value || ss.approved_title || '',
        approved_sign_data: ss.approved_sign_data || '',
        company_seal_data: ss.company_seal_data || '',
        auto_apply_sign: !!document.getElementById('ss_auto_apply_sign')?.checked,
        auto_apply_seal: !!document.getElementById('ss_auto_apply_seal')?.checked
    };
    const res = await fetch('/api/compliance-pt/sign-seal', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
        await loadPoliciesTrainingHub(true);
        alert(data.message);
    } else {
        alert('সংরক্ষণ ব্যর্থ হয়েছে।');
    }
}

// ---------------------------------------------------------------------
// ISOLATED A4 PRINT ENGINE (AUTO SEAL & SIGN + PHOTOS)
// ---------------------------------------------------------------------

function _buildPtSignSealBlockHtml(dateBn) {
    const ss = (ptOverviewData && ptOverviewData.sign_seal) || {};
    const showSign = !!ss.auto_apply_sign;
    const showSeal = !!ss.auto_apply_seal;

    const sigBox = (roleLbl, name, title, imgData) => `
        <div class="sig-col">
            <div class="sig-img-wrap">
                ${(showSign && imgData) ? `<img src="${imgData}" alt="Sign">` : ''}
            </div>
            <div class="sig-line"></div>
            <div class="sig-role">${roleLbl}</div>
            <div class="sig-name">${_ptEsc(name || '')}</div>
            <div class="sig-title">${_ptEsc(title || '')}</div>
            <div class="sig-date">তারিখঃ ${dateBn}</div>
        </div>`;

    const sealBox = `
        <div class="sig-col seal-col">
            <div class="seal-wrap">
                ${(showSeal && ss.company_seal_data)
                    ? `<img src="${ss.company_seal_data}" alt="Seal">`
                    : `<div class="seal-placeholder">অফিসিয়াল সিল<br>FAIR POLY LTD.</div>`}
            </div>
            <div class="sig-role">কোম্পানির সিল</div>
        </div>`;

    return `<div class="sig-grid">
        ${sigBox('প্রস্তুতকারক (Prepared By)', ss.prepared_name, ss.prepared_title, ss.prepared_sign_data)}
        ${sigBox('যাচাইকারী (Checked By)', ss.checked_name, ss.checked_title, ss.checked_sign_data)}
        ${sigBox('অনুমোদনকারী (Approved By)', ss.approved_name, ss.approved_title, ss.approved_sign_data)}
        ${sealBox}
    </div>`;
}

function _ptPrintInIframe(title, innerHtml) {
    const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><title>${_ptEsc(title)}</title>
    <style>
        @page { size: A4 portrait; margin: 12mm 13mm; }
        body { font-family: 'Hind Siliguri', 'SolaimanLipi', 'Segoe UI', Arial, sans-serif; color:#0f172a; margin:0; font-size:11.8px; line-height:1.5; }
        .doc-sheet { page-break-after:always; }
        .doc-sheet:last-child { page-break-after:auto; }
        .hdr { display:flex; align-items:center; justify-content:center; gap:14px; border-bottom:2px solid #0f172a; padding-bottom:8px; margin-bottom:10px; text-align:center; }
        .hdr img { width:48px; height:48px; object-fit:contain; }
        .hdr h2 { margin:0; font-size:19px; color:#0f172a; }
        .hdr h4 { margin:0; font-size:12.5px; color:#334155; }
        .hdr p { margin:2px 0 0 0; font-size:11px; color:#475569; }
        .doc-banner { text-align:center; background:#f1f5f9; border:1px solid #94a3b8; border-radius:6px; padding:7px 10px; margin-bottom:10px; }
        .doc-banner h3 { margin:0; font-size:14.5px; color:#0f172a; }
        .doc-banner div { font-size:11.5px; color:#1e3a8a; font-weight:600; margin-top:2px; }
        table.meta-tbl { width:100%; border-collapse:collapse; margin-bottom:10px; font-size:10.5px; }
        table.meta-tbl th, table.meta-tbl td { border:1px solid #64748b; padding:4px 6px; text-align:center; }
        table.meta-tbl th { background:#e2e8f0; font-weight:700; }
        .sec-title { font-size:12.5px; font-weight:800; color:#0f766e; border-bottom:1px solid #cbd5e1; padding-bottom:2px; margin:10px 0 5px 0; }
        .clauses { white-space:pre-line; text-align:justify; margin:4px 0 8px 0; }
        table.data-tbl { width:100%; border-collapse:collapse; margin:6px 0 10px 0; font-size:10.8px; }
        table.data-tbl th, table.data-tbl td { border:1px solid #475569; padding:5px 5px; }
        table.data-tbl th { background:#1e293b; color:#fff; }
        .photo-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:10px; }
        .photo-card { border:1.5px solid #64748b; border-radius:6px; overflow:hidden; page-break-inside:avoid; }
        .photo-card img { width:100%; height:195px; object-fit:cover; display:block; }
        .photo-card .ph-empty { height:180px; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:11px; background:#f8fafc; }
        .photo-card .ph-cap { padding:5px 8px; background:#f1f5f9; border-top:1px solid #cbd5e1; font-size:10.5px; font-weight:600; text-align:center; }
        .sig-grid { display:grid; grid-template-columns:1fr 1fr 1fr 0.9fr; gap:10px; margin-top:24px; page-break-inside:avoid; text-align:center; align-items:end; }
        .sig-img-wrap { height:46px; display:flex; align-items:flex-end; justify-content:center; margin-bottom:2px; }
        .sig-img-wrap img { max-height:44px; max-width:130px; object-fit:contain; }
        .sig-line { border-top:1px solid #0f172a; margin:0 6px 4px 6px; }
        .sig-role { font-size:10px; font-weight:800; color:#0f172a; }
        .sig-name { font-size:10.5px; font-weight:700; color:#1e3a8a; }
        .sig-title { font-size:9.5px; color:#475569; }
        .sig-date { font-size:9.5px; color:#64748b; }
        .seal-wrap { height:76px; display:flex; align-items:center; justify-content:center; margin-bottom:4px; }
        .seal-wrap img { max-height:74px; max-width:95px; object-fit:contain; }
        .seal-placeholder { width:70px; height:70px; border:1.5px dashed #94a3b8; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:8.5px; color:#94a3b8; line-height:1.2; }
    </style></head><body>${innerHtml}</body></html>`;

    let iframe = document.getElementById('ptPrintIframe');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'ptPrintIframe';
        iframe.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0;';
        document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => { iframe.contentWindow.focus(); iframe.contentWindow.print(); }, 240);
}

function _ptHeaderHtml() {
    const logoSrc = (typeof factorySettings !== 'undefined' && factorySettings.logo_data) ? factorySettings.logo_data : '/static/img/default_logo.png';
    const facBn = (typeof factorySettings !== 'undefined' && factorySettings.name_bn) ? factorySettings.name_bn : 'ফেয়ার পলি লিঃ';
    const facEn = (typeof factorySettings !== 'undefined' && factorySettings.name_en) ? factorySettings.name_en : 'FAIR POLY LTD.';
    const facAddr = (typeof factorySettings !== 'undefined' && factorySettings.address_bn) ? factorySettings.address_bn : 'কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।';
    return `<div class="hdr">
        <img src="${logoSrc}" alt="Logo" onerror="this.style.display='none'">
        <div><h2>${_ptEsc(facBn)}</h2><h4>${_ptEsc(facEn)}</h4><p>${_ptEsc(facAddr)}</p></div>
    </div>`;
}

function printPtPolicies(idList) {
    const all = (ptOverviewData && ptOverviewData.policies) || [];
    let list = all;
    if (Array.isArray(idList) && idList.length) {
        list = all.filter(p => idList.includes(p.id));
    }
    if (!list.length) return;

    const pages = list.map(p => {
        const effBn = _ptIsoToBnDate(p.effective_date);
        const revBn = _ptIsoToBnDate(p.review_date);
        return `<div class="doc-sheet">
            ${_ptHeaderHtml()}
            <div class="doc-banner">
                <h3>${_ptEsc(p.title_bn)}</h3>
                <div>${_ptEsc(p.title_en)}</div>
            </div>
            <table class="meta-tbl">
                <thead><tr><th>ডকুমেন্ট কোড</th><th>ভার্সন</th><th>কার্যকর তারিখ</th><th>পরবর্তী রিভিউ</th><th>ক্যাটাগরি</th></tr></thead>
                <tbody><tr>
                    <td><strong>${_ptEsc(p.policy_code)}</strong></td>
                    <td>v${_ptEsc(p.version)}</td>
                    <td><strong>${effBn}</strong></td>
                    <td>${revBn}</td>
                    <td>${_ptEsc(p.category)}</td>
                </tr></tbody>
            </table>
            <div style="font-size:10px; color:#334155; background:#f8fafc; border:1px solid #cbd5e1; padding:4px 8px; border-radius:4px; margin-bottom:8px;">
                <strong>প্রযোজ্য মানদণ্ড (Applicable Standards):</strong> ${_ptEsc(p.standards)}
            </div>
            <div class="sec-title">১. উদ্দেশ্য (Purpose)</div>
            <div class="clauses">${_ptEsc(p.purpose_bn)}</div>
            <div class="sec-title">২. আওতা (Scope)</div>
            <div class="clauses">${_ptEsc(p.scope_bn)}</div>
            <div class="sec-title">৩. নীতিমালার মূল ধারা (Policy Statements)</div>
            <div class="clauses">${_ptEsc(p.clauses_bn)}</div>
            <div class="sec-title">৪. রিপোর্টিং, তদন্ত ও রিভিউ (Reporting & Review)</div>
            <div class="clauses">${_ptEsc(p.reporting_bn)}</div>
            ${_buildPtSignSealBlockHtml(effBn)}
        </div>`;
    }).join('');

    _ptPrintInIframe('Fair Poly Compliance Policies 2027', pages);
}

function printPtTrainingPackage(moduleCode, sessionId) {
    const mod = (ptOverviewData.trainings || []).find(t => t.module_code === moduleCode);
    if (!mod) return;
    const sess = sessionId ? (ptOverviewData.sessions || []).find(s => s.id === sessionId) : null;
    const dateBn = _ptIsoToBnDate(sess ? sess.session_date : mod.effective_date);

    // Page 1: Full Training Manual
    const agendaRows = (mod.agenda || []).map((a, i) => `
        <tr>
            <td style="text-align:center;">${_ptToBnNum(i + 1)}</td>
            <td style="text-align:center; white-space:nowrap;">${_ptEsc(a.time)}</td>
            <td>${_ptEsc(a.topic)}</td>
            <td>${_ptEsc(a.method)}</td>
        </tr>`).join('');

    const page1 = `<div class="doc-sheet">
        ${_ptHeaderHtml()}
        <div class="doc-banner">
            <h3>কমপ্লায়েন্স ট্রেনিং ম্যানুয়াল: ${_ptEsc(mod.title_bn)}</h3>
            <div>${_ptEsc(mod.title_en)}</div>
        </div>
        <table class="meta-tbl">
            <thead><tr><th>মডিউল নং</th><th>কার্যকর তারিখ</th><th>সময়কাল</th><th>রিফ্রেশার</th><th>কাদের জন্য</th></tr></thead>
            <tbody><tr>
                <td><strong>${_ptEsc(mod.module_code)}</strong></td>
                <td><strong>${_ptIsoToBnDate(mod.effective_date)}</strong></td>
                <td>${_ptEsc(mod.duration_bn)}</td>
                <td>${_ptEsc(mod.frequency_bn)}</td>
                <td>${_ptEsc(mod.target_group)}</td>
            </tr></tbody>
        </table>
        <div style="font-size:10px; color:#334155; background:#f8fafc; border:1px solid #cbd5e1; padding:4px 8px; border-radius:4px; margin-bottom:8px;">
            <strong>বায়ার ও আইনি সূত্র:</strong> ${_ptEsc(mod.standards)}
        </div>
        <div class="sec-title">১. প্রশিক্ষণের উদ্দেশ্য (Objectives)</div>
        <div class="clauses">${_ptEsc(mod.objectives_bn)}</div>
        <div class="sec-title">২. প্রশিক্ষণের ধাপ ও পাঠ্যসূচি (Training Agenda)</div>
        <table class="data-tbl">
            <thead><tr><th style="width:36px;">ক্রম</th><th style="width:95px;">সময়</th><th>আলোচ্য বিষয়</th><th style="width:130px;">পদ্ধতি</th></tr></thead>
            <tbody>${agendaRows}</tbody>
        </table>
        <div class="sec-title">৩. কর্মীদের জন্য মূল করণীয় (Key Takeaways)</div>
        <div class="clauses">${_ptEsc(mod.key_points_bn)}</div>
        <div class="sec-title">৪. প্রশিক্ষণ পরবর্তী মূল্যায়ন প্রশ্নাবলি (Post-Training Evaluation)</div>
        <div class="clauses">${_ptEsc(mod.eval_questions_bn)}</div>
        ${_buildPtSignSealBlockHtml(dateBn)}
    </div>`;

    // Page 2: Signed Training Attendance Sheet
    const attendees = (sess && sess.attendees && sess.attendees.length) ? sess.attendees : [];
    let attRowsHtml = '';
    if (attendees.length) {
        attRowsHtml = attendees.map((a, i) => `
            <tr>
                <td style="text-align:center;">${_ptToBnNum(i + 1)}</td>
                <td style="text-align:center; font-weight:700;">${_ptEsc(a.emp_id_en)}</td>
                <td>${_ptEsc(a.name_bn || a.name_en)}</td>
                <td>${_ptEsc(a.designation)}</td>
                <td style="text-align:center;">${_ptEsc(a.section)}</td>
                <td style="text-align:center; font-weight:700; color:#065f46;">${_ptEsc(a.eval_result || 'Pass')} ✓</td>
                <td style="height:24px;"></td>
            </tr>`).join('');
    } else {
        for (let i = 1; i <= 18; i++) {
            attRowsHtml += `<tr>
                <td style="text-align:center;">${_ptToBnNum(i)}</td>
                <td></td><td></td><td></td><td></td><td></td><td style="height:24px;"></td>
            </tr>`;
        }
    }

    const page2 = `<div class="doc-sheet">
        ${_ptHeaderHtml()}
        <div class="doc-banner">
            <h3>ট্রেনিং উপস্থিতি ও মূল্যায়ন হাজিরা শিট (Training Attendance Sheet)</h3>
            <div>${_ptEsc(mod.module_code)} — ${_ptEsc(mod.title_bn)}</div>
        </div>
        <table class="meta-tbl">
            <tbody>
                <tr>
                    <td><strong>সেশন নং:</strong> ${_ptEsc(sess ? sess.session_no : '................')}</td>
                    <td><strong>তারিখ:</strong> ${dateBn}</td>
                    <td><strong>সময়:</strong> ${_ptEsc(sess ? sess.session_time : '................')}</td>
                </tr>
                <tr>
                    <td><strong>স্থান:</strong> ${_ptEsc(sess ? sess.venue : 'ফ্যাক্টরি ট্রেনিং রুম')}</td>
                    <td><strong>প্রশিক্ষক:</strong> ${_ptEsc(sess ? sess.trainer_name : (ptOverviewData.sign_seal?.prepared_name || ''))}</td>
                    <td><strong>মোট উপস্থিতি:</strong> ${attendees.length ? _ptToBnNum(attendees.length) + ' জন' : '........ জন'}</td>
                </tr>
            </tbody>
        </table>
        <table class="data-tbl">
            <thead>
                <tr>
                    <th style="width:34px;">ক্রম</th>
                    <th style="width:55px;">কার্ড নং</th>
                    <th>কর্মীর নাম</th>
                    <th>পদবী</th>
                    <th style="width:85px;">সেকশন</th>
                    <th style="width:65px;">মূল্যায়ন</th>
                    <th style="width:110px;">কর্মীর স্বাক্ষর</th>
                </tr>
            </thead>
            <tbody>${attRowsHtml}</tbody>
        </table>
        ${_buildPtSignSealBlockHtml(dateBn)}
    </div>`;

    // Page 3: Photo Evidence Gallery
    const photos = (sess && sess.photos && sess.photos.length) ? sess.photos : [];
    const photoCards = photos.length
        ? photos.map((ph, i) => `
            <div class="photo-card">
                <img src="${ph.data_url}" alt="Photo ${i + 1}">
                <div class="ph-cap">ছবি-${_ptToBnNum(i + 1)}: ${_ptEsc(ph.caption || mod.title_bn)} (${dateBn})</div>
            </div>`).join('')
        : [1, 2, 3, 4].map(n => `
            <div class="photo-card">
                <div class="ph-empty">📸 ট্রেনিং ফটো এভিডেন্স – ${_ptToBnNum(n)}<br>(অ্যাপ থেকে ছবি আপলোড করলে এখানে যুক্ত হবে)</div>
                <div class="ph-cap">ছবি-${_ptToBnNum(n)}: ${_ptEsc(mod.title_bn)}</div>
            </div>`).join('');

    const page3 = `<div class="doc-sheet">
        ${_ptHeaderHtml()}
        <div class="doc-banner">
            <h3>ট্রেনিং ফটো এভিডেন্স রিপোর্ট (Training Photo Evidence)</h3>
            <div>${_ptEsc(mod.module_code)} — ${_ptEsc(mod.title_bn)} | তারিখঃ ${dateBn}</div>
        </div>
        <div class="photo-grid">${photoCards}</div>
        ${_buildPtSignSealBlockHtml(dateBn)}
    </div>`;

    _ptPrintInIframe(`${mod.module_code} Training Package`, page1 + page2 + page3);
}
