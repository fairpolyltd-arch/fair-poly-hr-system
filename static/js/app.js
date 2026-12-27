// =====================================================================
// FAIR POLY LTD. - HR & PERSONAL FILE MANAGEMENT APPLICATION (JS)
// =====================================================================

let currentEmployee = null;
let allEmployees = [];
let factorySettings = {
    name_bn: 'ফেয়ার পলি লিঃ',
    name_en: 'FAIR POLY LTD.',
    address_bn: 'কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।',
    address_en: 'Kandi Boliarpur, Horindhora, Hemayetpur, Savar, Dhaka.',
    phone: '০১৭৭৭-৬৭৬৫২৬, ০১৮১৬-৩৭২৮৪৮',
    logo_data: '',
    hr_head_title: 'ব্যবস্থাপক (প্রশাসন, মানবসম্পদ ও কমপ্লায়েন্স)'
};
let currentTabIndex = 18;

let workerPhotoData = '';
let nomineePhotoData = '';
let factoryLogoData = '';
let currentLeaveRecords = [];

// Default appraisal criteria
const appraisalCriteria = [
    { id: 1, name: 'Quality of Work (কাজের গুণগত মান)' },
    { id: 2, name: 'Quantity of Work (কাজের পরিমাণ/উৎপাদন)' },
    { id: 3, name: 'Acceptance of Responsibility (দায়িত্ব গ্রহণের যোগ্যতা)' },
    { id: 4, name: 'Behavior & Attitude (আচার-ব্যবহার ও মনোভাব)' },
    { id: 5, name: 'Discipline (শৃংখলা ও নিয়মানুবর্তিতা)' },
    { id: 6, name: 'Attendance & Punctuality (উপস্থিতি ও সময়ানুবর্তিতা)' },
    { id: 7, name: 'Co-Operativeness & Team Work (সহযোগিতার মনোভাব)' },
    { id: 8, name: 'Safety & Cleanliness (নিরাপত্তা ও পরিষ্কার-পরিচ্ছন্নতা)' }
];

let currentAppraisalData = [
    { a: '✓', b: '', c: '', d: '', score: 'A' },
    { a: '', b: '✓', c: '', d: '', score: 'B' },
    { a: '', b: '✓', c: '', d: '', score: 'B' },
    { a: '✓', b: '', c: '', d: '', score: 'A' },
    { a: '✓', b: '', c: '', d: '', score: 'A' },
    { a: '', b: '✓', c: '', d: '', score: 'B' },
    { a: '✓', b: '', c: '', d: '', score: 'A' },
    { a: '✓', b: '', c: '', d: '', score: 'A' }
];

// Numerals
const bnDigits = {'0':'০','1':'১','2':'২','3':'৩','4':'৪','5':'৫','6':'৬','7':'৭','8':'৮','9':'৯'};
const enDigits = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};

function toBnNum(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[0-9]/g, w => bnDigits[w] || w);
}

function toEnNum(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[০-৯]/g, w => enDigits[w] || w);
}

function getTodayBn() {
    const d = new Date();
    const day = toBnNum(String(d.getDate()).padStart(2, '0'));
    const month = toBnNum(String(d.getMonth() + 1).padStart(2, '0'));
    const year = toBnNum(String(d.getFullYear()));
    return `${day}.${month}.${year}`;
}

function getTodayIso() {
    return new Date().toISOString().split('T')[0];
}

// Sync ID numbers
function syncNumbers(val, targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    if (targetId.endsWith('_en')) {
        el.value = toEnNum(val);
    } else {
        el.value = toBnNum(val);
    }
    updateAllDocumentsFromForm();
}


function syncBnDateToEn(bnVal) {
    if (!bnVal) return;
    const enVal = toEnNum(bnVal).trim();
    const parts = enVal.split(/[./-]/);
    if (parts.length === 3) {
        let d = parts[0].padStart(2, '0');
        let m = parts[1].padStart(2, '0');
        let y = parts[2];
        if (y.length === 2) y = '20' + y;
        const iso = `${y}-${m}-${d}`;
        const elEn = document.getElementById('joining_date_en');
        if (elEn) elEn.value = iso;
    }
    calculateAge();
    calculateFinalSettlement();
    updateAllDocumentsFromForm();
}

function syncEnglishName(val) {
    const dup = document.getElementById('name_en_dup');
    if (dup && dup !== document.activeElement) dup.value = val;
    updateAllDocumentsFromForm();
}

function syncFromDuplicateName(val) {
    const orig = document.getElementById('name_en');
    if (orig && orig !== document.activeElement) orig.value = val;
    updateAllDocumentsFromForm();
}

function syncDesignation(val) {
    const dup = document.getElementById('designation_display');
    if (dup && dup !== document.activeElement) dup.value = val;
    updateAllDocumentsFromForm();
}

function syncFromDuplicateDesignation(val) {
    const orig = document.getElementById('designation_bn');
    if (orig && orig !== document.activeElement) orig.value = val;
    updateAllDocumentsFromForm();
}

function syncFromDuplicateGrade(val) {
    const orig = document.getElementById('grade');
    if (orig && orig !== document.activeElement) {
        orig.value = val;
        onGradeSelectChange(val);
    }
}

function syncJoiningDate(isoVal) {
    if (!isoVal) return;
    const parts = isoVal.split('-');
    if (parts.length === 3) {
        document.getElementById('joining_date_bn').value = `${toBnNum(parts[2])}.${toBnNum(parts[1])}.${toBnNum(parts[0])}`;
    }
    calculateAge();
    calculateFinalSettlement();
    updateAllDocumentsFromForm();
}

// Tab navigation
function switchTab(index) {
    currentTabIndex = index;
    document.querySelectorAll('.doc-item').forEach((btn) => {
        const onclickAttr = btn.getAttribute('onclick') || '';
        btn.classList.toggle('active', onclickAttr === `switchTab(${index})`);
    });
    document.querySelectorAll('.tab-pane').forEach((pane) => {
        pane.classList.remove('active');
    });
    const targetPane = document.getElementById(`tab-${index}`);
    if (targetPane) {
        targetPane.classList.add('active');
    }

    const contentArea = document.querySelector('.content-area');
    if (contentArea) {
        contentArea.scrollTop = 0;
    }

    // Sync top module buttons
    const btnDashboard = document.getElementById('btnTopDashboard');
    const btnPersonal = document.getElementById('btnTopPersonal');
    const btnSalary = document.getElementById('btnTopSalary');
    const btnDaily = document.getElementById('btnTopDaily');
    const btnLeave = document.getElementById('btnTopLeave');
    const btnPolicies = document.getElementById('btnTopPolicies');
    if (btnDashboard) btnDashboard.classList.toggle('active', index === 18);
    if (btnLeave) btnLeave.classList.toggle('active', index === 19);
    if (btnPolicies) btnPolicies.classList.toggle('active', index === 21);
    if (btnPersonal && btnSalary && btnDaily) {
        btnPersonal.classList.toggle('active', index < 14 || index === 16 || index === 17);
        btnSalary.classList.toggle('active', index === 14);
        btnDaily.classList.toggle('active', index === 15);
    }

    const sideDashboard = document.getElementById('sideBtnDashboard');
    const sideSalary = document.getElementById('sideBtnSalary');
    const sideDaily = document.getElementById('sideBtnDaily');
    const sideLeave = document.getElementById('sideBtnLeave');
    if (sideDashboard) sideDashboard.classList.toggle('active', index === 18);
    if (sideSalary) sideSalary.classList.toggle('active', index === 14);
    if (sideDaily) sideDaily.classList.toggle('active', index === 15);
    if (sideLeave) sideLeave.classList.toggle('active', index === 19);

    if (index === 18) {
        loadDashboard();
    } else if (index === 19) {
        loadLeaveManagement();
    } else if (index === 21) {
        if (typeof loadPoliciesTrainingHub === 'function') loadPoliciesTrainingHub();
    } else if (index === 14) {
        fetchPayrollData();
    } else if (index === 15) {
        const viewMonthly = document.getElementById('attSubMonthlyView');
        const viewOT = document.getElementById('attSubOTView');
        if (viewOT && viewOT.style.display !== 'none') {
            loadMonthlyOtSubtotal();
        } else if (viewMonthly && viewMonthly.style.display !== 'none') {
            loadMonthlyAttendance();
        } else {
            loadDailyAttendance();
        }
    } else {
        updateAllDocumentsFromForm();
    }

    // Update mobile active doc indicator
    const mobileDocName = document.getElementById('mobileActiveDocName');
    if (mobileDocName) {
        if (index === 18) {
            mobileDocName.textContent = 'মাস্টার ড্যাশবোর্ড';
        } else if (index === 19) {
            mobileDocName.textContent = 'লিভ ম্যানেজমেন্ট ও ছুটি রেজিস্টার';
        } else if (index === 21) {
            mobileDocName.textContent = 'কমপ্লায়েন্স পলিসি ও ট্রেনিং ম্যানুয়াল (২০২৭)';
        } else if (index === 14) {
            mobileDocName.textContent = 'মাসিক স্যালারি ও অ্যাটেন্ডেন্স শিট';
        } else if (index === 15) {
            mobileDocName.textContent = 'দৈনিক হাজিরা ও লাইভ পাঞ্চ';
        } else {
            const activeDoc = document.querySelector('.doc-menu .doc-item.active .doc-name');
            if (activeDoc) {
                mobileDocName.textContent = activeDoc.textContent.trim();
            }
        }
    }

    // Auto close mobile drawer on tab selection
    if (window.innerWidth <= 992) {
        closeMobileSidebar();
    }
}

// Mobile Sidebar Drawer Handlers
function toggleMobileSidebar() {
    const sidebar = document.querySelector('.sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar && backdrop) {
        const isOpen = sidebar.classList.contains('mobile-open');
        if (isOpen) {
            closeMobileSidebar();
        } else {
            sidebar.classList.add('mobile-open');
            backdrop.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }
}

function closeMobileSidebar() {
    const sidebar = document.querySelector('.sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
}

// Top Module Navigation Handler
function switchMainModule(moduleName) {
    if (moduleName === 'dashboard') {
        switchTab(18);
    } else if (moduleName === 'leave') {
        switchTab(19);
    } else if (moduleName === 'policies') {
        switchTab(21);
    } else if (moduleName === 'personal') {
        // If coming from dashboard, salary, daily or leave, restore master entry or last active personal tab
        let target = (currentTabIndex < 14 || currentTabIndex === 16 || currentTabIndex === 17) ? currentTabIndex : 0;
        switchTab(target);
    } else if (moduleName === 'salary') {
        switchTab(14);
    } else if (moduleName === 'daily') {
        switchTab(15);
    }
}

// ---------------------------------------------------------------------
// 1. GRADE SELECTION & SALARY (GAZETTE 2023: 51593_44441.PDF)
// ---------------------------------------------------------------------

// Exact Gazette 2023 Scale Definitions
const GAZETTE_GRADES = {
    // শ্রমিক পদবিন্যাস (তফসিল-ক)
    'ট্রেনি': {
        gross: 9875, basic: 4950, houseRent: 2475, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'শিক্ষানবিশ শ্রমিক', title_en: 'Apprentice / Trainee'
    },
    '৪': {
        gross: 12500, basic: 6700, houseRent: 3350, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'সহকারী অপারেটর / হেলপার', title_en: 'Assistant Operator / Helper'
    },
    '৩': {
        gross: 13550, basic: 7400, houseRent: 3700, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'জুনিয়র অপারেটর', title_en: 'Junior Operator'
    },
    '২': {
        gross: 14273, basic: 7882, houseRent: 3941, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'সাধারণ অপারেটর', title_en: 'General Operator'
    },
    '১': {
        gross: 15035, basic: 8390, houseRent: 4195, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'সিনিয়র অপারেটর', title_en: 'Senior Operator'
    },
    // কর্মচারী পদবিন্যাস (তফসিল-খ)
    'কর্মচারী-শিক্ষানবিশ': {
        gross: 9950, basic: 5000, houseRent: 2500, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'শিক্ষানবিশ কর্মচারী', title_en: 'Apprentice Staff'
    },
    'কর্মচারী-৪': {
        gross: 12800, basic: 6900, houseRent: 3450, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'পিয়ন / দারোয়ান / ক্লিনার', title_en: 'Peon / Cleaner / Guard'
    },
    'কর্মচারী-৩': {
        gross: 15200, basic: 8500, houseRent: 4250, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'অফিস সহকারী / ডাটা এন্ট্রি অপারেটর', title_en: 'Office Assistant / Data Entry'
    },
    'কর্মচারী-২': {
        gross: 16750, basic: 9533, houseRent: 4767, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'হিসাব সহকারী / ক্যাশিয়ার', title_en: 'Accounts Assistant / Cashier'
    },
    'কর্মচারী-১': {
        gross: 18800, basic: 10900, houseRent: 5450, medical: 750, food: 1250, conveyance: 450,
        title_bn: 'স্টোর কিপার / উচ্চমান সহকারী', title_en: 'Store Keeper / Senior Assistant'
    }
};

// Exact Bangladesh Gazette 2026 (Dec 12, 2026) Scale Definitions (Applicable for Dec 2026+ Joiners)
// Allowances: Medical 1,000 + Conveyance 730 + Food 1,500 = 3,230 Tk
const GAZETTE_GRADES_2026 = {
    'ট্রেনি': { gross: 13505, basic: 6850, houseRent: 3425, medical: 1000, food: 1500, conveyance: 730, title_bn: 'শিক্ষানবিশ শ্রমিক', title_en: 'Apprentice / Trainee' },
    '৪': { gross: 17000, basic: 9180, houseRent: 4590, medical: 1000, food: 1500, conveyance: 730, title_bn: 'সহকারী অপারেটর / হেলপার', title_en: 'Assistant Operator / Helper' },
    '৩': { gross: 19202, basic: 10648, houseRent: 5324, medical: 1000, food: 1500, conveyance: 730, title_bn: 'জুনিয়র অপারেটর', title_en: 'Junior Operator' },
    '২': { gross: 20000, basic: 11180, houseRent: 5590, medical: 1000, food: 1500, conveyance: 730, title_bn: 'অপারেটর', title_en: 'Operator' },
    '১': { gross: 21500, basic: 12180, houseRent: 6090, medical: 1000, food: 1500, conveyance: 730, title_bn: 'সিনিয়র অপারেটর', title_en: 'Senior Operator' },
    'কর্মচারী-শিক্ষানবিশ': { gross: 13610, basic: 6920, houseRent: 3460, medical: 1000, food: 1500, conveyance: 730, title_bn: 'শিক্ষানবিশ কর্মচারী', title_en: 'Apprentice Staff' },
    'কর্মচারী-৪': { gross: 17450, basic: 9480, houseRent: 4740, medical: 1000, food: 1500, conveyance: 730, title_bn: 'পিয়ন / দারোয়ান / ক্লিনার', title_en: 'Peon / Cleaner / Guard' },
    'কর্মচারী-৩': { gross: 21005, basic: 11850, houseRent: 5925, medical: 1000, food: 1500, conveyance: 730, title_bn: 'অফিস সহকারী / সিকিউরিটি গার্ড / ড্রাইভার', title_en: 'Office Assistant / Security Guard / Driver' },
    'কর্মচারী-২': { gross: 22010, basic: 12520, houseRent: 6260, medical: 1000, food: 1500, conveyance: 730, title_bn: 'হিসাব সহকারী / ক্যাশিয়ার / ড্রাইভার (হেভি)', title_en: 'Accounts Assistant / Cashier / Heavy Driver' },
    'কর্মচারী-১': { gross: 26300, basic: 15380, houseRent: 7690, medical: 1000, food: 1500, conveyance: 730, title_bn: 'স্টোর কিপার / উচ্চমান সহকারী', title_en: 'Store Keeper / Senior Assistant' }
};

function isGazette2026JoinDate(joinEnArg, joinBnArg, gazetteYearArg) {
    // If employee profile has already been migrated to 2026 Gazette (e.g., Jan 2027 increment applied)
    const gy = (gazetteYearArg !== undefined) ? String(gazetteYearArg || '') : ((joinEnArg === undefined && currentEmployee && currentEmployee.gazette_year) ? String(currentEmployee.gazette_year) : '');
    if (gy === '2026') return true;
    const rawEn = (joinEnArg !== undefined) ? joinEnArg : (document.getElementById('joining_date_en')?.value || '');
    const rawBn = (joinBnArg !== undefined) ? joinBnArg : (document.getElementById('joining_date_bn')?.value || '');
    const bnMap = { '০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9' };
    const toEn = (s) => String(s || '').replace(/[০-৯]/g, ch => bnMap[ch] || ch).trim();
    for (const raw of [toEn(rawEn), toEn(rawBn)]) {
        if (!raw) continue;
        // YYYY-MM-DD or YYYY.MM.DD
        let m = raw.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
        if (m) {
            const y = parseInt(m[1], 10), mo = parseInt(m[2], 10);
            if (y > 2026 || (y === 2026 && mo >= 12)) return true;
            return false;
        }
        // DD.MM.YYYY or DD-MM-YYYY
        m = raw.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/);
        if (m) {
            const y = parseInt(m[3], 10), mo = parseInt(m[2], 10);
            if (y > 2026 || (y === 2026 && mo >= 12)) return true;
            return false;
        }
    }
    return false;
}

function onGradeSelectChange(val) {
    const gradeEl = document.getElementById('grade');
    const grossEl = document.getElementById('gross_salary');
    const desigBn = document.getElementById('designation_bn');
    const desigEn = document.getElementById('designation_en');

    gradeEl.value = val;
    const activeGrades = isGazette2026JoinDate() ? GAZETTE_GRADES_2026 : GAZETTE_GRADES;

    if (activeGrades[val]) {
        const item = activeGrades[val];
        grossEl.value = item.gross;
        if (!desigBn.value || desigBn.value === 'হেলপার' || desigBn.value === 'সহকারী / হেলপার' || desigBn.value.includes('অপারেটর') || desigBn.value.includes('শিক্ষানবিশ')) {
            desigBn.value = item.title_bn;
        }
        if (!desigEn.value || desigEn.value === 'Helper' || desigEn.value === 'Assistant Operator / Helper' || desigEn.value.includes('Operator') || desigEn.value.includes('Trainee')) {
            desigEn.value = item.title_en;
        }
    }

    calculateSalary();
}

function calculateSalary() {
    let grossVal = parseFloat(document.getElementById('gross_salary').value) || 0;
    const gradeVal = document.getElementById('grade').value;
    const pctVal = parseFloat(document.getElementById('increment_pct').value) || 5; // Gazette clause 13/14: 5% annual increment

    const useG26 = isGazette2026JoinDate();
    const activeGrades = useG26 ? GAZETTE_GRADES_2026 : GAZETTE_GRADES;
    // Gazette 2026 (Dec 2026+): Medical 1,000 + Food 1,500 + Conveyance 730 = 3,230 Tk
    // Gazette 2023 (Pre-Dec 2026): Medical 750 + Food 1,250 + Conveyance 450 = 2,450 Tk
    const medical = useG26 ? 1000 : 750;
    const food = useG26 ? 1500 : 1250;
    const conveyance = useG26 ? 730 : 450;
    const totalAllowances = medical + food + conveyance;

    let basic = 0;
    let houseRent = 0;
    let otRate = '0.00';

    // If grade is known in Gazette table, use exact gazette breakdown
    if (activeGrades[gradeVal] && grossVal === activeGrades[gradeVal].gross) {
        basic = activeGrades[gradeVal].basic;
        houseRent = activeGrades[gradeVal].houseRent;
        otRate = (basic / 104).toFixed(2);
    } else if (grossVal > totalAllowances) {
        // Gazette Formula: Gross = Basic + House Rent (50% of Basic) + Allowances
        basic = Math.round((grossVal - totalAllowances) / 1.5);
        houseRent = Math.round(basic * 0.5);

        const sum = basic + houseRent + totalAllowances;
        if (sum !== grossVal) {
            houseRent += (grossVal - sum);
        }

        // Section 108: OT hourly rate = Basic / 104
        otRate = (basic / 104).toFixed(2);
    }

    // Minimum Wage compliance warning
    const minWageNotice = document.getElementById('minWageWarning');
    const isApprentice = (gradeVal === 'ট্রেনি' || gradeVal === 'কর্মচারী-শিক্ষানবিশ' || grossVal === 9875 || grossVal === 9950 || grossVal === 13505 || grossVal === 13610);
    const minReq = useG26 ? 17000 : 12500;
    if (minWageNotice) {
        if (grossVal > 0 && grossVal < minReq && !isApprentice) {
            minWageNotice.style.display = 'block';
            minWageNotice.innerHTML = useG26
                ? `⚠️ <strong>আইনগত সতর্কতাঃ</strong> বাংলাদেশ গেজেট ২০২৬ (ডিসেম্বর ২০২৬) অনুযায়ী নিয়মিত কর্মীর সর্বনিম্ন গ্রস মজুরি <strong>১৭,০০০ টাকা</strong> হওয়া বাধ্যতামূলক। (বর্তমান ইনপুট: ${toBnNum(grossVal)} টাকা)`
                : `⚠️ <strong>আইনগত সতর্কতাঃ</strong> বাংলাদেশ গেজেট ২০২৩ (অতিরিক্ত সংখ্যা) অনুযায়ী নিয়মিত কর্মীর সর্বনিম্ন গ্রস মজুরি <strong>১২,৫০০ টাকা</strong> হওয়া বাধ্যতামূলক। (বর্তমান ইনপুট: ${toBnNum(grossVal)} টাকা)`;
        } else {
            minWageNotice.style.display = 'none';
        }
    }

    // Annual Increment: 5% as per Gazette Clause 14
    const newBasic = Math.round(basic * (1 + (pctVal / 100)));
    const newHouseRent = Math.round(newBasic * 0.5);
    const newGross = newBasic + newHouseRent + totalAllowances;

    // Update Live Calculation Chips
    document.getElementById('calcBasic').textContent = toBnNum(basic);
    document.getElementById('calcHouseRent').textContent = toBnNum(houseRent);
    document.getElementById('calcMedical').textContent = toBnNum(medical);
    document.getElementById('calcFood').textContent = toBnNum(food);
    document.getElementById('calcConveyance').textContent = toBnNum(conveyance);
    document.getElementById('calcOtRate').textContent = toBnNum(otRate);
    document.getElementById('calcNewGross').textContent = toBnNum(newGross);

    calculateFinalSettlement();
    updateAllDocumentsFromForm();
}

// ---------------------------------------------------------------------
// 2. AGE & SERVICE DURATION CALCULATION
// ---------------------------------------------------------------------

function calculateAge() {
    const dobVal = document.getElementById('dob').value;
    const ageEl = document.getElementById('calcAge');
    if (!dobVal) {
        ageEl.value = '';
        return;
    }
    const dob = new Date(dobVal);
    const today = new Date();
    
    let years = today.getFullYear() - dob.getFullYear();
    let months = today.getMonth() - dob.getMonth();
    let days = today.getDate() - dob.getDate();

    if (days < 0) {
        months -= 1;
        days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    }
    if (months < 0) {
        years -= 1;
        months += 12;
    }

    ageEl.value = `${years} Years ${months} Months ${days} Days (${toBnNum(years)} বছর ${toBnNum(months)} মাস ${toBnNum(days)} দিন)`;
    updateAllDocumentsFromForm();
}

// ---------------------------------------------------------------------
// 3. FINAL SETTLEMENT UNDER BANGLADESH LABOUR ACT 2006 (UPDATED)
// ---------------------------------------------------------------------

function calculateFinalSettlement() {
    const gross = parseFloat(document.getElementById('gross_salary').value) || 0;
    const gradeVal = document.getElementById('grade').value;
    const allowances = 2450;
    const basic = Math.max(0, Math.round((gross - allowances) / 1.5));

    const joiningIso = document.getElementById('joining_date_en').value;
    let sepIso = document.getElementById('separation_date').value;
    if (!sepIso) {
        sepIso = getTodayIso();
        document.getElementById('separation_date').value = sepIso;
    }

    let serviceYears = 1;
    let serviceMonths = 0;
    let serviceDays = 0;

    if (joiningIso && sepIso) {
        const jDate = new Date(joiningIso);
        const sDate = new Date(sepIso);
        
        let y = sDate.getFullYear() - jDate.getFullYear();
        let m = sDate.getMonth() - jDate.getMonth();
        let d = sDate.getDate() - jDate.getDate();

        if (d < 0) {
            m -= 1;
            d += new Date(sDate.getFullYear(), sDate.getMonth(), 0).getDate();
        }
        if (m < 0) {
            y -= 1;
            m += 12;
        }

        serviceYears = Math.max(0, y);
        serviceMonths = Math.max(0, m);
        serviceDays = Math.max(0, d);
    }

    const serviceStr = `${toBnNum(serviceYears)} বছর, ${toBnNum(serviceMonths)} মাস, ${toBnNum(serviceDays)} দিন`;
    const servField = document.getElementById('calcServicePeriod');
    if (servField) servField.value = serviceStr;

    const lastDays = parseInt(document.getElementById('last_month_days').value) || 0;
    const elDays = parseInt(document.getElementById('el_balance_days').value) || 0;
    const noticeDays = parseInt(document.getElementById('notice_pay_days').value) || 0;
    const deduction = parseFloat(document.getElementById('settlement_deduction').value) || 0;
    const reason = document.getElementById('separation_reason').value;

    // 1. Wages Due (Last month days)
    const wagesDue = Math.round((gross / 30) * lastDays);

    // 2. Earned Leave Encashment under Section 117 (at gross wage rate)
    const elAmount = Math.round((gross / 30) * elDays);

    // 3. Service Benefit / Gratuity under Section 27(4) / 20 / 26
    let compAmount = 0;
    if (reason === 'স্বেচ্ছায় ইস্তফা') {
        if (serviceYears >= 5 && serviceYears < 10) {
            compAmount = Math.round((basic / 30) * 14 * serviceYears);
        } else if (serviceYears >= 10) {
            compAmount = Math.round(basic * serviceYears);
        }
    } else {
        // Termination / Retrenchment: 30 days basic per year
        compAmount = Math.round(basic * serviceYears);
    }

    // 4. Notice Pay
    const noticePayAmount = Math.round((gross / 30) * noticeDays);

    const totalDues = wagesDue + elAmount + compAmount + noticePayAmount;
    const netPayable = Math.max(0, totalDues - deduction);

    const netField = document.getElementById('calcNetPayable');
    if (netField) netField.value = `${toBnNum(netPayable)} ৳`;

    // DOM sets for settlement tab
    setAll('d-sep-date', sepIso);
    setAll('d-service-period', serviceStr);
    setAll('d-sep-reason', reason);
    setAll('d-last-days', toBnNum(lastDays));
    setAll('d-wages-due', toBnNum(wagesDue));
    setAll('d-el-days', toBnNum(elDays));
    setAll('d-el-amount', toBnNum(elAmount));
    setAll('d-comp-amount', toBnNum(compAmount));
    setAll('d-notice-pay-days', toBnNum(noticeDays));
    setAll('d-notice-pay-amount', toBnNum(noticePayAmount));
    setAll('d-total-dues', `${toBnNum(totalDues)} ৳`);
    setAll('d-deduction', toBnNum(deduction));
    const dNetEl = document.getElementById('dNetPayable');
    if (dNetEl) dNetEl.textContent = `${toBnNum(netPayable)} ৳`;
}

// ---------------------------------------------------------------------
// 4. NOTICE TYPE HANDLING (LETTERS 1, 2, 3)
// ---------------------------------------------------------------------

function onNoticeTypeChange(val) {
    const box = document.getElementById('noticeActionBox');
    if (box) {
        box.style.display = (val && val !== 'none') ? 'block' : 'none';
    }
    updateAllDocumentsFromForm();
}

function goToSelectedNoticeTab() {
    const val = document.getElementById('notice_type').value;
    if (val === 'letter_1') switchTab(10);
    else if (val === 'letter_2') switchTab(11);
    else if (val === 'letter_3') switchTab(12);
}

// ---------------------------------------------------------------------
// 5. PHOTO UPLOADS & FACTORY LOGO
// ---------------------------------------------------------------------

function handlePhotoUpload(e, type) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        const base64 = evt.target.result;
        if (type === 'worker') {
            workerPhotoData = base64;
            setWorkerPhoto(base64);
        } else if (type === 'nominee') {
            nomineePhotoData = base64;
            setNomineePhoto(base64);
        }
    };
    reader.readAsDataURL(file);
}

function removePhoto(type) {
    if (type === 'worker') {
        workerPhotoData = '';
        setWorkerPhoto('');
    } else if (type === 'nominee') {
        nomineePhotoData = '';
        setNomineePhoto('');
    }
}

function setWorkerPhoto(src) {
    const preview = document.getElementById('workerPhotoPreview');
    const placeholder = document.getElementById('workerPhotoPlaceholder');
    const idPhoto = document.getElementById('idCardPhotoImg');
    const idPlaceholder = document.getElementById('idPhotoPlaceholder');
    const sideImg = document.getElementById('sidebarAvatarImg');
    const sidePlaceholder = document.getElementById('sidebarAvatarPlaceholder');

    // Document photo elements (Appointment letter, Job application, Fitness form, Gate pass)
    const docImgs = document.querySelectorAll('.docWorkerPhotoImg');
    const docPlaceholders = document.querySelectorAll('.docWorkerPhotoPlaceholder');

    if (src) {
        if (preview) { preview.src = src; preview.style.display = 'block'; }
        if (placeholder) placeholder.style.display = 'none';

        if (idPhoto) { idPhoto.src = src; idPhoto.style.display = 'block'; }
        if (idPlaceholder) idPlaceholder.style.display = 'none';

        if (sideImg) { sideImg.src = src; sideImg.style.display = 'block'; }
        if (sidePlaceholder) sidePlaceholder.style.display = 'none';

        docImgs.forEach(img => {
            img.src = src;
            img.style.display = 'block';
        });
        docPlaceholders.forEach(ph => {
            ph.style.display = 'none';
        });
    } else {
        if (preview) { preview.src = ''; preview.style.display = 'none'; }
        if (placeholder) placeholder.style.display = 'block';

        if (idPhoto) { idPhoto.src = ''; idPhoto.style.display = 'none'; }
        if (idPlaceholder) idPlaceholder.style.display = 'block';

        if (sideImg) { sideImg.src = ''; sideImg.style.display = 'none'; }
        if (sidePlaceholder) sidePlaceholder.style.display = 'block';

        docImgs.forEach(img => {
            img.src = '';
            img.style.display = 'none';
        });
        docPlaceholders.forEach(ph => {
            ph.style.display = 'block';
        });
    }
}

function setNomineePhoto(src) {
    const preview = document.getElementById('nomineePhotoPreview');
    const placeholder = document.getElementById('nomineePhotoPlaceholder');
    if (src) {
        if (preview) { preview.src = src; preview.style.display = 'block'; }
        if (placeholder) placeholder.style.display = 'none';
    } else {
        if (preview) { preview.src = ''; preview.style.display = 'none'; }
        if (placeholder) placeholder.style.display = 'block';
    }
}

// ---------------------------------------------------------------------
// 6. PERFORMANCE APPRAISAL TABLE GENERATOR WITH TICKS/CROSSES & SCORES
// ---------------------------------------------------------------------

function renderAppraisalTable() {
    const tbody = document.getElementById('appraisalTbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    appraisalCriteria.forEach((item, idx) => {
        const rowData = currentAppraisalData[idx] || { a: '', b: '', c: '', d: '', score: 'B' };
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="text-align:center;">${idx + 1}</td>
            <td><strong>${item.name}</strong></td>
            <td style="padding:2px;">
                <select class="appraisal-select" onchange="onAppraisalChange(${idx}, 'a', this.value)">
                    <option value="" ${rowData.a === '' ? 'selected' : ''}>-</option>
                    <option value="✓" ${rowData.a === '✓' ? 'selected' : ''}>✓</option>
                    <option value="✗" ${rowData.a === '✗' ? 'selected' : ''}>✗</option>
                </select>
            </td>
            <td style="padding:2px;">
                <select class="appraisal-select" onchange="onAppraisalChange(${idx}, 'b', this.value)">
                    <option value="" ${rowData.b === '' ? 'selected' : ''}>-</option>
                    <option value="✓" ${rowData.b === '✓' ? 'selected' : ''}>✓</option>
                    <option value="✗" ${rowData.b === '✗' ? 'selected' : ''}>✗</option>
                </select>
            </td>
            <td style="padding:2px;">
                <select class="appraisal-select" onchange="onAppraisalChange(${idx}, 'c', this.value)">
                    <option value="" ${rowData.c === '' ? 'selected' : ''}>-</option>
                    <option value="✓" ${rowData.c === '✓' ? 'selected' : ''}>✓</option>
                    <option value="✗" ${rowData.c === '✗' ? 'selected' : ''}>✗</option>
                </select>
            </td>
            <td style="padding:2px;">
                <select class="appraisal-select" onchange="onAppraisalChange(${idx}, 'd', this.value)">
                    <option value="" ${rowData.d === '' ? 'selected' : ''}>-</option>
                    <option value="✓" ${rowData.d === '✓' ? 'selected' : ''}>✓</option>
                    <option value="✗" ${rowData.d === '✗' ? 'selected' : ''}>✗</option>
                </select>
            </td>
            <td style="padding:2px;">
                <select class="appraisal-select" style="font-weight:700; color:#1e3a8a;" onchange="onAppraisalChange(${idx}, 'score', this.value)">
                    <option value="A" ${rowData.score === 'A' ? 'selected' : ''}>A</option>
                    <option value="B" ${rowData.score === 'B' ? 'selected' : ''}>B</option>
                    <option value="C" ${rowData.score === 'C' ? 'selected' : ''}>C</option>
                    <option value="D" ${rowData.score === 'D' ? 'selected' : ''}>D</option>
                </select>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function onAppraisalChange(rowIdx, colKey, val) {
    if (!currentAppraisalData[rowIdx]) {
        currentAppraisalData[rowIdx] = { a: '', b: '', c: '', d: '', score: 'B' };
    }
    currentAppraisalData[rowIdx][colKey] = val;
}

// ---------------------------------------------------------------------
// 6.1 MULTI-ENTRY LEAVE AUTOMATION (FORM - 9 LEAVE REGISTER)
// ---------------------------------------------------------------------

function openAddLeaveModal() {
    try {
        const modal = document.getElementById('leaveModal');
        if (!modal) {
            console.error('leaveModal not found in DOM');
            return;
        }
        const todayIso = getTodayIso();
        const form = document.getElementById('leaveEntryForm');
        if (form) form.reset();
        
        const startIsoEl = document.getElementById('modal_leave_start_iso');
        if (startIsoEl) startIsoEl.value = todayIso;
        
        const daysEl = document.getElementById('modal_leave_days');
        if (daysEl) daysEl.value = '1';
        
        syncModalLeaveStartDate(todayIso);
        
        const approverEl = document.getElementById('modal_leave_approver');
        if (approverEl) approverEl.value = 'ম্যানেজার (এইচ.আর)';
        
        modal.style.display = 'flex';
    } catch(err) {
        console.error('Error opening leave modal:', err);
    }
}

function closeLeaveModal(e) {
    if (!e || e.target.id === 'leaveModal' || e.target.classList.contains('btn-close') || e.target.classList.contains('btn-secondary')) {
        document.getElementById('leaveModal').style.display = 'none';
    }
}

function syncModalLeaveStartDate(isoVal) {
    if (!isoVal) return;
    const parts = isoVal.split('-');
    if (parts.length === 3) {
        const bnFormatted = `${toBnNum(parts[2])}.${toBnNum(parts[1])}.${toBnNum(parts[0])}`;
        document.getElementById('modal_leave_date_bn').value = bnFormatted;
    }
}

function syncModalLeaveEndDate(isoVal) {
    if (!isoVal) return;
    const startIso = document.getElementById('modal_leave_start_iso').value;
    if (startIso) {
        const start = new Date(startIso);
        const end = new Date(isoVal);
        const diffTime = end - start;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        if (diffDays > 0) {
            document.getElementById('modal_leave_days').value = diffDays;
        }
    }
}

function saveLeaveEntry() {
    const type = document.getElementById('modal_leave_type').value;
    const days = parseFloat(document.getElementById('modal_leave_days').value) || 1;
    const startIso = document.getElementById('modal_leave_start_iso').value;
    const endIso = document.getElementById('modal_leave_end_iso').value;
    const dateBn = document.getElementById('modal_leave_date_bn').value || getTodayBn();
    const reason = document.getElementById('modal_leave_reason').value || 'ছুটি মঞ্জুর';
    const approver = document.getElementById('modal_leave_approver').value || 'ম্যানেজার (এইচ.আর)';

    const newEntry = {
        id: Date.now(),
        type: type, // 'CL', 'SL', 'EL'
        days: days,
        startIso: startIso,
        endIso: endIso,
        dateBn: dateBn,
        reason: reason,
        approver: approver
    };

    currentLeaveRecords.push(newEntry);
    document.getElementById('leaveModal').style.display = 'none';
    renderLeaveModule();
    updateAllDocumentsFromForm();
}

function deleteLeaveEntry(entryId) {
    if (!confirm('আপনি কি এই ছুটির এন্ট্রি মুছে ফেলতে চান?')) return;
    currentLeaveRecords = currentLeaveRecords.filter(r => r.id !== entryId);
    renderLeaveModule();
    updateAllDocumentsFromForm();
}

let currentLeaveEntitlement = null;
let _lastLeaveEntEmpId = null;
let _lrPrevElDebounce = null;

function _getEntryYear(entry, fallbackYear) {
    const raw = (entry && (entry.startIso || entry.start || entry.dateBn)) || '';
    if (!raw) return fallbackYear;
    const en = toEnNum(String(raw)).trim();
    const mIso = en.match(/^(\d{4})[.\-\/]/);
    if (mIso) return parseInt(mIso[1], 10);
    const mDmy = en.match(/[.\-\/](\d{4})$/);
    if (mDmy) return parseInt(mDmy[1], 10);
    return fallbackYear;
}

function onLeaveRegisterYearChanged() {
    const yrSel = document.getElementById('lrYearSelect');
    const startIn = document.getElementById('lrYearStartDateInput');
    const prevElIn = document.getElementById('lrPrevElOverride');
    const yr = yrSel ? parseInt(yrSel.value, 10) : new Date().getFullYear();
    if (startIn) startIn.value = `${yr}-01-01`;
    if (prevElIn) prevElIn.value = '';
    fetchLeaveRegisterEntitlement(false);
}

function onLeaveRegisterPrevElInput() {
    if (_lrPrevElDebounce) clearTimeout(_lrPrevElDebounce);
    _lrPrevElDebounce = setTimeout(() => {
        fetchLeaveRegisterEntitlement(true);
    }, 220);
}

async function fetchLeaveRegisterEntitlement(useCurrentInputs) {
    const empId = (document.getElementById('emp_id_en')?.value || '').trim();
    const yrSel = document.getElementById('lrYearSelect');
    const startIn = document.getElementById('lrYearStartDateInput');
    const prevElIn = document.getElementById('lrPrevElOverride');
    const box = document.getElementById('lrCalcBreakdownBox');

    const yr = (yrSel && yrSel.value) ? parseInt(yrSel.value, 10) : new Date().getFullYear();
    if (!empId) {
        currentLeaveEntitlement = null;
        renderForm9Table();
        updateLeaveSummaryChips();
        return;
    }

    const qs = new URLSearchParams({ emp_id: empId, year: String(yr) });
    if (useCurrentInputs) {
        if (startIn && startIn.value) qs.set('year_start', startIn.value);
        if (prevElIn && prevElIn.value !== '') qs.set('prev_el_override', prevElIn.value);
    }

    try {
        const res = await fetch(`/api/employee-leave-entitlement?${qs.toString()}`);
        const data = await res.json();
        if (!data.success || !data.entitlement) return;

        currentLeaveEntitlement = data.entitlement;
        const ent = data.entitlement;

        // Populate saved inputs when loading fresh (not while user is typing)
        if (!useCurrentInputs) {
            if (startIn) startIn.value = data.saved_year_start || ent.year_start_iso || `${yr}-01-01`;
            if (prevElIn) {
                prevElIn.value = (data.saved_prev_el_override !== null && data.saved_prev_el_override !== undefined)
                    ? data.saved_prev_el_override : '';
            }
        }

        // Update breakdown banner
        if (box) {
            const joinTxt = ent.joining_date_iso ? formatIsoToBn(ent.joining_date_iso) : 'উল্লেখ নেই';
            const clNote = ent.is_new_joiner_in_year
                ? `নতুন কর্মী (যোগদান থেকে ${toBnNum(ent.pro_rata_days)} দিন অনুপাতে প্রো-রাটা)`
                : `১ জানুয়ারি রিসেট (পূর্ণ কোটা)`;
            const elCapNote = ent.el_capped
                ? ` <span style="color:#b45309; font-weight:700;">(মোট ${toBnNum(ent.el_raw_total)} দিন → আইনি সীমা ${toBnNum(ent.el_cap)} দিন)</span>`
                : ` (সর্বোচ্চ সীমা: ${toBnNum(ent.el_cap)} দিন)`;
            box.innerHTML = `
                <div><strong>📋 বাংলাদেশ শ্রম আইন ২০০৬ (ধারা ১১৫, ১১৬, ১১৭) হিসাব — ${toBnNum(ent.year)} সাল</strong> | ক্যাটাগরি: <b>${ent.category_bn}</b> | যোগদান: <b>${joinTxt}</b></div>
                <div style="margin-top:3px;">
                    • <strong>নৈমিত্তিক (CL):</strong> <b>${toBnNum(ent.cl_entitled)} দিন</b> &nbsp;|&nbsp;
                    <strong>অসুস্থতা (SL):</strong> <b>${toBnNum(ent.sl_entitled)} দিন</b> <span style="color:#475569;">(${clNote})</span>
                </div>
                <div style="margin-top:2px;">
                    • <strong>অর্জিত ছুটি (EL):</strong> আগের বছরের অবশিষ্ট <b>${toBnNum(ent.el_prev_carry)} দিন</b> + নতুন অর্জিত <b>${toBnNum(ent.el_newly_earned)} দিন</b> = <strong style="color:#0f766e;">${toBnNum(ent.el_entitled)} দিন</strong>${elCapNote}<br>
                    <span style="font-size:11px; color:#475569;">হিসাবের ভিত্তি: ${ent.el_calc_source}${ent.manual_override_used ? ' (ম্যানুয়াল ক্যারি-ফরোয়ার্ড প্রয়োগকৃত)' : ''}</span>
                </div>
            `;
        }

        // Sync Form 16 quota inputs unless user explicitly customized template quotas
        const laQCl = document.getElementById('laQuotaCl');
        const laQSl = document.getElementById('laQuotaSl');
        const laQEl = document.getElementById('laQuotaEl');
        if (laQCl) laQCl.value = ent.cl_entitled;
        if (laQSl) laQSl.value = ent.sl_entitled;
        if (laQEl) laQEl.value = ent.el_entitled;

        renderForm9Table();
        updateLeaveSummaryChips();
        syncLeaveAppPreview();
    } catch (e) {
        console.error('Error fetching leave entitlement:', e);
    }
}

async function saveLeaveRegisterSettings() {
    const empId = (document.getElementById('emp_id_en')?.value || '').trim();
    const yr = parseInt(document.getElementById('lrYearSelect')?.value || new Date().getFullYear(), 10);
    const startVal = (document.getElementById('lrYearStartDateInput')?.value || '').trim();
    const prevElVal = document.getElementById('lrPrevElOverride')?.value;
    if (!empId) {
        alert('⚠️ অনুগ্রহ করে আগে একজন কর্মী নির্বাচন করুন।');
        return;
    }
    try {
        const res = await fetch('/api/employee-leave-entitlement/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                emp_id: empId,
                year: yr,
                year_start_date: startVal,
                prev_el_override: prevElVal
            })
        });
        const data = await res.json();
        alert(data.success ? data.message : `⚠️ ${data.message || 'সেভ করা যায়নি।'}`);
        await fetchLeaveRegisterEntitlement(false);
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function resetLeaveRegisterSettings() {
    const empId = (document.getElementById('emp_id_en')?.value || '').trim();
    const yr = parseInt(document.getElementById('lrYearSelect')?.value || new Date().getFullYear(), 10);
    if (!empId) return;
    try {
        const res = await fetch('/api/employee-leave-entitlement/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emp_id: empId, year: yr, reset: true })
        });
        const data = await res.json();
        const startIn = document.getElementById('lrYearStartDateInput');
        const prevElIn = document.getElementById('lrPrevElOverride');
        if (startIn) startIn.value = `${yr}-01-01`;
        if (prevElIn) prevElIn.value = '';
        await fetchLeaveRegisterEntitlement(false);
        alert(data.success ? `✅ ${data.message}` : '✅ অটো রিসেট সম্পন্ন হয়েছে।');
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

function renderLeaveModule() {
    renderLeaveEntriesMasterTable();
    renderForm9Table();
    updateLeaveSummaryChips();
}

function updateLeaveSummaryChips() {
    const targetYear = parseInt(document.getElementById('lrYearSelect')?.value || new Date().getFullYear(), 10);
    let clTotal = 0;
    let slTotal = 0;
    let elTotal = 0;

    currentLeaveRecords.forEach(r => {
        if (_getEntryYear(r, targetYear) !== targetYear) return;
        if (r.breakdown && typeof r.breakdown === 'object' && Object.keys(r.breakdown).length > 0) {
            clTotal += parseFloat(r.breakdown.CL || 0) || 0;
            slTotal += parseFloat(r.breakdown.SL || 0) || 0;
            elTotal += parseFloat(r.breakdown.EL || 0) || 0;
        } else {
            const d = parseFloat(r.days) || 0;
            if (r.type === 'CL') clTotal += d;
            else if (r.type === 'SL') slTotal += d;
            else if (r.type === 'EL') elTotal += d;
        }
    });

    const maxCl = (currentLeaveEntitlement && currentLeaveEntitlement.cl_entitled !== undefined) ? currentLeaveEntitlement.cl_entitled : 10;
    const maxSl = (currentLeaveEntitlement && currentLeaveEntitlement.sl_entitled !== undefined) ? currentLeaveEntitlement.sl_entitled : 14;
    const maxEl = (currentLeaveEntitlement && currentLeaveEntitlement.el_entitled !== undefined) ? currentLeaveEntitlement.el_entitled : 18;

    const sumClEl = document.getElementById('summaryCl');
    const sumSlEl = document.getElementById('summarySl');
    const sumElEl = document.getElementById('summaryEl');
    const sumTotalEl = document.getElementById('summaryTotalTaken');

    if (sumClEl) sumClEl.textContent = `${toBnNum(clTotal)} / ${toBnNum(maxCl)}`;
    if (sumSlEl) sumSlEl.textContent = `${toBnNum(slTotal)} / ${toBnNum(maxSl)}`;
    if (sumElEl) sumElEl.textContent = `${toBnNum(elTotal)} / ${toBnNum(maxEl)}`;
    if (sumTotalEl) sumTotalEl.textContent = toBnNum(clTotal + slTotal + elTotal);

    // Sync legacy hidden inputs & balance spans
    const hCl = document.getElementById('leave_cl_taken');
    const hSl = document.getElementById('leave_sl_taken');
    const hEl = document.getElementById('leave_el_taken');
    const hDate = document.getElementById('leave_start_date');

    if (hCl) hCl.value = clTotal;
    if (hSl) hSl.value = slTotal;
    if (hEl) hEl.value = elTotal;
    if (hDate && currentLeaveRecords.length > 0) {
        hDate.value = currentLeaveRecords[currentLeaveRecords.length - 1].dateBn;
    }

    setAll('d-leave-cl', toBnNum(clTotal));
    setAll('d-leave-sl', toBnNum(slTotal));
    setAll('d-leave-el', toBnNum(elTotal));
    setAll('d-bal-cl', toBnNum(Math.max(0, maxCl - clTotal)));
    setAll('d-bal-sl', toBnNum(Math.max(0, maxSl - slTotal)));
    setAll('d-bal-el', toBnNum(Math.max(0, maxEl - elTotal)));
}

function renderLeaveEntriesMasterTable() {
    const tbody = document.getElementById('leaveEntriesTbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (currentLeaveRecords.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center; color:#94a3b8; padding:18px;">
                    এখনও কোনো ছুটির এন্ট্রি যোগ করা হয়নি। উপরের <strong>"➕ নতুন ছুটির এন্ট্রি যোগ করুন"</strong> বাটনে ক্লিক করে ছুটির তথ্য যোগ করুন।
                </td>
            </tr>
        `;
        return;
    }

    currentLeaveRecords.forEach((entry, idx) => {
        let typeBadge = '';
        if (entry.breakdown && typeof entry.breakdown === 'object' && Object.keys(entry.breakdown).length > 1) {
            const parts = Object.entries(entry.breakdown).filter(([, v]) => Number(v) > 0).map(([k, v]) => {
                const cls = k === 'CL' ? 'badge-leave-cl' : (k === 'SL' ? 'badge-leave-sl' : 'badge-leave-el');
                return `<span class="badge-leave ${cls}" style="margin-right:3px;">${k}: ${toBnNum(v)} দিন</span>`;
            });
            typeBadge = parts.join(' ');
        } else if (entry.type === 'CL') {
            typeBadge = '<span class="badge-leave badge-leave-cl">নৈমিত্তিক (CL)</span>';
        } else if (entry.type === 'SL') {
            typeBadge = '<span class="badge-leave badge-leave-sl">অসুস্থতা (SL)</span>';
        } else {
            typeBadge = '<span class="badge-leave badge-leave-el">অর্জিত (EL)</span>';
        }

        const dateRangeText = entry.endIso && entry.endIso !== entry.startIso
            ? `${entry.dateBn} - ${formatIsoToBn(entry.endIso)}`
            : entry.dateBn;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${toBnNum(idx + 1)}</strong></td>
            <td><strong>${dateRangeText}</strong></td>
            <td>${typeBadge}</td>
            <td><strong style="color:#0f172a;">${toBnNum(entry.days)}</strong> দিন</td>
            <td>${entry.reason || '-'}</td>
            <td>${entry.approver || '-'}</td>
            <td>
                <button type="button" class="btn-icon-del" onclick="deleteLeaveEntry(${entry.id})" title="মুছুন">
                    🗑️ মুছুন
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function formatIsoToBn(iso) {
    if (!iso) return '';
    const parts = iso.split('-');
    if (parts.length === 3) {
        return `${toBnNum(parts[2])}.${toBnNum(parts[1])}.${toBnNum(parts[0])}`;
    }
    return iso;
}

function renderForm9Table() {
    const tbody = document.getElementById('leaveRegisterTbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const ent = currentLeaveEntitlement;
    const targetYear = (ent && ent.year) ? ent.year : parseInt(document.getElementById('lrYearSelect')?.value || new Date().getFullYear(), 10);
    const startIso = document.getElementById('lrYearStartDateInput')?.value || (ent && ent.effective_open_iso) || `${targetYear}-01-01`;
    const startBn = formatIsoToBn(startIso);

    let remCL = (ent && ent.cl_entitled !== undefined) ? ent.cl_entitled : 10;
    let remSL = (ent && ent.sl_entitled !== undefined) ? ent.sl_entitled : 14;
    let remEL = (ent && ent.el_entitled !== undefined) ? ent.el_entitled : 18;

    // Update printable header metadata & column quota labels
    const elYrLbl = document.getElementById('lrDocYearLabel');
    const elStartLbl = document.getElementById('lrDocStartDateLabel');
    const elCatLbl = document.getElementById('lrDocCategoryLabel');
    const thCl = document.getElementById('lrThCl');
    const thSl = document.getElementById('lrThSl');
    const thEl = document.getElementById('lrThEl');
    if (elYrLbl) elYrLbl.textContent = toBnNum(targetYear);
    if (elStartLbl) elStartLbl.textContent = startBn;
    if (elCatLbl && ent) elCatLbl.textContent = `${ent.category_bn} — EL সীমা ${toBnNum(ent.el_cap)} দিন`;
    if (thCl) thCl.textContent = `নৈমিত্তিক (${toBnNum(remCL)} দিন)`;
    if (thSl) thSl.textContent = `অসুস্থতা (${toBnNum(remSL)} দিন)`;
    if (thEl) thEl.textContent = `অর্জিত ছুটি (${toBnNum(remEL)} দিন)`;

    // Opening Balance Row (as of editable Year Start Date / Joining Date)
    let openSubNote = 'বছরের প্রারম্ভিক ব্যালেন্স';
    if (ent && ent.is_new_joiner_in_year) {
        openSubNote = 'নতুন যোগদান — আনুপাতিক কোটা';
    } else if (ent && (ent.el_prev_carry > 0 || ent.el_newly_earned > 0)) {
        openSubNote = `প্রারম্ভিক ব্যালেন্স (আগের EL: ${toBnNum(ent.el_prev_carry)} + নতুন: ${toBnNum(ent.el_newly_earned)})`;
    }

    const trOpen = document.createElement('tr');
    trOpen.style.background = '#f8fafc';
    trOpen.innerHTML = `
        <td style="text-align:left; padding-left:8px;"><strong>${startBn}</strong><br><span style="font-size:10.5px; color:#475569;">${openSubNote}</span></td>
        <td>-</td>
        <td>-</td>
        <td>-</td>
        <td><strong>${toBnNum(remCL)} দিন</strong></td>
        <td><strong>${toBnNum(remSL)} দিন</strong></td>
        <td><strong>${toBnNum(remEL)} দিন</strong></td>
        <td>স্বাক্ষরিত</td>
        <td>স্বাক্ষরিত</td>
    `;
    tbody.appendChild(trOpen);

    // Filter records belonging to targetYear only (CL/SL reset every Jan 1)
    const yearRecords = (currentLeaveRecords || []).filter(r => _getEntryYear(r, targetYear) === targetYear);

    yearRecords.forEach((r) => {
        let takenCL = '-';
        let takenSL = '-';
        let takenEL = '-';

        if (r.breakdown && typeof r.breakdown === 'object' && Object.keys(r.breakdown).length > 0) {
            const dCl = parseFloat(r.breakdown.CL || 0) || 0;
            const dSl = parseFloat(r.breakdown.SL || 0) || 0;
            const dEl = parseFloat(r.breakdown.EL || 0) || 0;
            if (dCl > 0) { remCL = Math.max(0, remCL - dCl); takenCL = `<strong>${toBnNum(dCl)} দিন</strong>`; }
            if (dSl > 0) { remSL = Math.max(0, remSL - dSl); takenSL = `<strong>${toBnNum(dSl)} দিন</strong>`; }
            if (dEl > 0) { remEL = Math.max(0, remEL - dEl); takenEL = `<strong>${toBnNum(dEl)} দিন</strong>`; }
        } else {
            const d = parseFloat(r.days) || 0;
            if (r.type === 'CL') {
                remCL = Math.max(0, remCL - d);
                takenCL = `<strong>${toBnNum(d)} দিন</strong>`;
            } else if (r.type === 'SL') {
                remSL = Math.max(0, remSL - d);
                takenSL = `<strong>${toBnNum(d)} দিন</strong>`;
            } else if (r.type === 'EL') {
                remEL = Math.max(0, remEL - d);
                takenEL = `<strong>${toBnNum(d)} দিন</strong>`;
            }
        }

        const dateDesc = `${r.dateBn} (${r.reason || 'ছুটি'})`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="text-align:left; padding-left:8px;">${dateDesc}</td>
            <td>${takenCL}</td>
            <td>${takenSL}</td>
            <td>${takenEL}</td>
            <td><strong>${toBnNum(remCL)} দিন</strong></td>
            <td><strong>${toBnNum(remSL)} দিন</strong></td>
            <td><strong>${toBnNum(remEL)} দিন</strong></td>
            <td>অনুমোদিত</td>
            <td>স্বাক্ষর</td>
        `;
        tbody.appendChild(tr);
    });

    // Empty rows to maintain clean A4 official Form-9 format
    const totalRows = yearRecords.length + 1;
    for (let i = totalRows; i < 6; i++) {
        const trEmpty = document.createElement('tr');
        trEmpty.innerHTML = `<td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>`;
        tbody.appendChild(trEmpty);
    }

    // Year-End Closing Summary Row (Shows CL/SL reset & EL carry-forward to next year!)
    const trClose = document.createElement('tr');
    trClose.style.background = '#fffbeb';
    trClose.style.fontWeight = 'bold';
    trClose.innerHTML = `
        <td style="text-align:left; padding-left:8px;">৩১.১২.${toBnNum(targetYear)} (বছর শেষে অবশিষ্ট)<br><span style="font-size:10px; font-weight:normal; color:#92400e;">CL/SL জানুয়ারিতে রিসেট; অবশিষ্ট EL পরবর্তী বছরে যোগ হবে</span></td>
        <td colspan="3" style="font-size:11px; color:#475569;">অবশিষ্ট ব্যালেন্স ➔</td>
        <td><strong>${toBnNum(remCL)} দিন</strong></td>
        <td><strong>${toBnNum(remSL)} দিন</strong></td>
        <td style="color:#0f766e; background:#f0fdfa;"><strong>${toBnNum(remEL)} দিন</strong></td>
        <td>-</td>
        <td>-</td>
    `;
    tbody.appendChild(trClose);
}

// ---------------------------------------------------------------------
// 7. FACTORY SETUP MODAL & APPLIED SETTINGS
// ---------------------------------------------------------------------

async function fetchFactorySettings() {
    try {
        const res = await fetch('/api/factory');
        const data = await res.json();
        if (data.success && data.settings) {
            factorySettings = data.settings;
            applyFactorySettings();
        }
    } catch (e) {
        console.error('Error fetching factory settings:', e);
    }
}

function applyFactorySettings() {
    const logoSrc = factorySettings.logo_data || '/static/img/default_logo.png';
    const nameBn = factorySettings.name_bn || 'ফেয়ার পলি লিঃ';
    const nameEn = factorySettings.name_en || 'FAIR POLY LTD.';
    const addrBn = factorySettings.address_bn || 'কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।';
    const phone = factorySettings.phone || '০১৭৭৭-৬৭৬৫২৬';
    const hrTitle = factorySettings.hr_head_title || 'ব্যবস্থাপক (প্রশাসন, মানবসম্পদ ও কমপ্লায়েন্স)';

    const navLogo = document.getElementById('navLogo');
    if (navLogo) navLogo.src = logoSrc;

    const navName = document.getElementById('navFactoryNameBn');
    if (navName) navName.textContent = `${nameBn} (${nameEn})`;

    const navAddr = document.getElementById('navFactoryAddress');
    if (navAddr) navAddr.textContent = addrBn;

    // Apply to print documents
    setAll('printFactoryNameBn', nameBn);
    setAll('printFactoryNameEn', nameEn);
    setAll('printFactoryAddress', addrBn);
    setAll('printFactoryPhone', phone);
    setAll('printHrHead', hrTitle);

    document.querySelectorAll('.printLogoImg').forEach(img => {
        img.src = logoSrc;
    });
}

function openFactoryModal() {
    document.getElementById('fact_name_bn').value = factorySettings.name_bn || '';
    document.getElementById('fact_name_en').value = factorySettings.name_en || '';
    document.getElementById('fact_address_bn').value = factorySettings.address_bn || '';
    document.getElementById('fact_address_en').value = factorySettings.address_en || '';
    document.getElementById('fact_phone').value = factorySettings.phone || '';
    document.getElementById('fact_hr_title').value = factorySettings.hr_head_title || '';
    const logoPrev = document.getElementById('factLogoPreview');
    if (logoPrev) logoPrev.src = factorySettings.logo_data || '/static/img/default_logo.png';

    document.getElementById('factoryModal').style.display = 'flex';
}

function closeFactoryModal(e) {
    if (!e || e.target.id === 'factoryModal' || e.target.classList.contains('btn-close')) {
        document.getElementById('factoryModal').style.display = 'none';
    }
}

function handleFactoryLogoUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
        factoryLogoData = evt.target.result;
        document.getElementById('factLogoPreview').src = factoryLogoData;
    };
    reader.readAsDataURL(file);
}

async function saveFactorySettings() {
    const payload = {
        name_bn: document.getElementById('fact_name_bn').value,
        name_en: document.getElementById('fact_name_en').value,
        address_bn: document.getElementById('fact_address_bn').value,
        address_en: document.getElementById('fact_address_en').value,
        phone: document.getElementById('fact_phone').value,
        hr_head_title: document.getElementById('fact_hr_title').value,
        logo_data: factoryLogoData || factorySettings.logo_data
    };

    try {
        const res = await fetch('/api/factory', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await res.json();
        if (result.success) {
            factorySettings = payload;
            applyFactorySettings();
            document.getElementById('factoryModal').style.display = 'none';
            alert('ফ্যাক্টরি সেটআপ সফলভাবে সংরক্ষিত হয়েছে!');
        }
    } catch (e) {
        console.error('Error saving factory settings:', e);
    }
}

// ---------------------------------------------------------------------
// 8. UPDATE ALL DOCUMENTS & REALTIME QR CODE GENERATOR
// ---------------------------------------------------------------------

function updateAllDocumentsFromForm() {
    const idBn = document.getElementById('emp_id_bn').value || '';
    const idEn = document.getElementById('emp_id_en').value || '';
    const nameBn = document.getElementById('name_bn').value || '';
    const nameEn = document.getElementById('name_en').value || '';
    const fatherBn = document.getElementById('father_bn').value || '';
    const fatherEn = document.getElementById('father_en').value || '';
    const fatherOcc = document.getElementById('father_occ').value || '';
    const motherBn = document.getElementById('mother_bn').value || '';
    const motherOcc = document.getElementById('mother_occ').value || '';
    const spouseBn = document.getElementById('spouse_bn').value || '';
    const spouseOcc = document.getElementById('spouse_occ').value || '';
    const designationBn = document.getElementById('designation_bn').value || '';
    const designationEn = document.getElementById('designation_en').value || '';
    const grade = document.getElementById('grade').value || '';
    const gross = parseFloat(document.getElementById('gross_salary').value) || 0;
    const sectionBn = document.getElementById('section_bn').value || '';
    const sectionEn = document.getElementById('section_en').value || '';
    const lineNo = document.getElementById('line_no').value || '';
    const joiningBn = document.getElementById('joining_date_bn').value || '';
    const dob = document.getElementById('dob').value || '';
    const age = document.getElementById('calcAge').value || '';

    // Address
    const permVillage = document.getElementById('perm_village_bn').value || '';
    const permPost = document.getElementById('perm_post_bn').value || '';
    const permThana = document.getElementById('perm_thana_bn').value || '';
    const permDist = document.getElementById('perm_dist_bn').value || '';

    const presVillage = document.getElementById('pres_village_bn').value || '';
    const presVillageEn = document.getElementById('pres_village_en').value || '';
    const presPost = document.getElementById('pres_post_bn').value || '';
    const presThana = document.getElementById('pres_thana_bn').value || '';
    const presDist = document.getElementById('pres_dist_bn').value || '';

    const religion = document.getElementById('religion').value || '';
    const nationality = document.getElementById('nationality').value || '';
    const nid = document.getElementById('nid_no').value || '';
    const blood = document.getElementById('blood_group').value || '';
    const marital = document.getElementById('marital_status').value || '';
    const children = document.getElementById('children_count').value || '০';
    const education = document.getElementById('education').value || '';
    const experience = document.getElementById('experience_years').value || '০';
    const prevCompany = document.getElementById('prev_company').value || '';
    const mobile = document.getElementById('emergency_mobile').value || '';
    const heightFeet = document.getElementById('height_feet').value || '';
    const heightInch = document.getElementById('height_inch').value || '';
    const weight = document.getElementById('weight_kg').value || '';
    const idMark = document.getElementById('id_mark').value || 'নাই';
    const incPct = document.getElementById('increment_pct').value || '9';
    const incEffective = document.getElementById('increment_effective').value || 'সেপ্টেম্বর, ২০২৬';

    // Salary breakdown (Dec 2026+ joiners use Gazette 2026: 1000 + 1500 + 730 = 3230; pre-Dec 2026 use Gazette 2023)
    const useG26Doc = isGazette2026JoinDate();
    let medical = useG26Doc ? 1000 : 750;
    let food = useG26Doc ? 1500 : 1250;
    let conveyance = useG26Doc ? 730 : 450;
    let allowances = medical + food + conveyance;

    const isTrainee = (!useG26Doc && (grade === 'ট্রেনি' || gross === 9875));
    if (isTrainee) {
        medical = 750; food = 1250; conveyance = 450; allowances = 2450;
    }

    let basic = 0;
    let houseRent = 0;
    let otRate = '0.00';

    if (gross > allowances) {
        basic = Math.round((gross - allowances) / 1.5);
        houseRent = Math.round(basic * 0.5);
        const sum = basic + houseRent + allowances;
        if (sum !== gross) {
            houseRent += (gross - sum);
        }
        otRate = (basic / 104).toFixed(2);
    }

    const newBasic = Math.round(basic * (1 + (parseFloat(incPct) / 100)));
    const newHouseRent = Math.round(newBasic * 0.5);
    const newGross = newBasic + newHouseRent + allowances;

    // Sidebar card update
    document.getElementById('sidebarEmpName').textContent = nameBn || 'নতুন কর্মী';
    document.getElementById('sidebarEmpDesignation').textContent = designationBn || '-';
    document.getElementById('sidebarEmpId').textContent = idBn || '-';
    document.getElementById('sidebarEmpSection').textContent = sectionBn || '-';

    setAll('d-id-bn', idBn);
    setAll('d-id-en', idEn);
    setAll('d-name-bn', nameBn);
    setAll('d-name-en', nameEn);
    setAll('d-father-bn', fatherBn);
    setAll('d-father-en', fatherEn);
    setAll('d-father-occ', fatherOcc);
    setAll('d-mother-bn', motherBn);
    setAll('d-mother-occ', motherOcc);
    setAll('d-spouse-bn', spouseBn || '-');
    setAll('d-spouse-occ', spouseOcc || '-');
    setAll('d-designation-bn', designationBn);
    setAll('d-designation-en', designationEn);
    setAll('d-grade', toBnNum(grade));
    setAll('d-section-bn', sectionBn);
    setAll('d-section-en', sectionEn);
    setAll('d-line', toBnNum(lineNo));
    setAll('d-joining-bn', joiningBn);
    setAll('d-dob', dob);
    setAll('d-age', age);
    setAll('d-age-years', toBnNum(age.split(' ')[0] || ''));
    setAll('d-today', getTodayBn());

    // Addresses
    setAll('d-perm-village', permVillage);
    setAll('d-perm-post', permPost);
    setAll('d-perm-thana', permThana);
    setAll('d-perm-dist', permDist);

    setAll('d-pres-village', presVillage);
    setAll('d-pres-post', presPost);
    setAll('d-pres-thana', presThana);
    setAll('d-pres-dist', presDist);
    setAll('d-pres-full', `গ্রামঃ ${presVillage}, ডাকঘরঃ ${presPost}, থানাঃ ${presThana}, জেলাঃ ${presDist}`);
    setAll('d-pres-en', `${presVillageEn}, Hemayetpur, Savar, Dhaka`);

    setAll('d-religion', religion);
    setAll('d-nationality', nationality);
    setAll('d-nid', toBnNum(nid));
    setAll('d-blood', blood || '-');
    setAll('d-marital', marital);
    setAll('d-children', toBnNum(children));
    setAll('d-education', education);
    setAll('d-exp', toBnNum(experience));
    setAll('d-prev-comp', prevCompany);
    setAll('d-mobile', mobile);
    setAll('d-height', `${toBnNum(heightFeet)} ফুট ${toBnNum(heightInch)} ইঞ্চি`);
    setAll('d-weight', toBnNum(weight));
    setAll('d-id-mark', idMark);

    // Salary fields
    setAll('d-gross', toBnNum(gross));
    setAll('d-basic', toBnNum(basic));
    setAll('d-house-rent', toBnNum(houseRent));
    setAll('d-medical', toBnNum(medical));
    setAll('d-food', toBnNum(food));
    setAll('d-conveyance', toBnNum(conveyance));
    setAll('d-ot-rate', toBnNum(otRate));

    // Increment fields
    setAll('d-inc-pct', toBnNum(incPct));
    setAll('d-inc-month', incEffective);
    setAll('d-inc-today', getTodayBn());
    setAll('d-new-basic', toBnNum(newBasic));
    setAll('d-new-house', toBnNum(newHouseRent));
    setAll('d-new-gross', toBnNum(newGross));

    // Leave Register Form-9 fields (Bangladesh Labour Act 2006 dynamic entitlement)
    const clTaken = parseInt(document.getElementById('leave_cl_taken').value) || 0;
    const slTaken = parseInt(document.getElementById('leave_sl_taken').value) || 0;
    const elTaken = parseInt(document.getElementById('leave_el_taken').value) || 0;
    const lDate = document.getElementById('leave_start_date').value || getTodayBn();

    const entCl = (currentLeaveEntitlement && currentLeaveEntitlement.emp_id === idEn) ? currentLeaveEntitlement.cl_entitled : 10;
    const entSl = (currentLeaveEntitlement && currentLeaveEntitlement.emp_id === idEn) ? currentLeaveEntitlement.sl_entitled : 14;
    const entEl = (currentLeaveEntitlement && currentLeaveEntitlement.emp_id === idEn) ? currentLeaveEntitlement.el_entitled : 18;

    setAll('d-leave-date', lDate);
    setAll('d-leave-cl', toBnNum(clTaken));
    setAll('d-leave-sl', toBnNum(slTaken));
    setAll('d-leave-el', toBnNum(elTaken));
    setAll('d-bal-cl', toBnNum(Math.max(0, entCl - clTaken)));
    setAll('d-bal-sl', toBnNum(Math.max(0, entSl - slTaken)));
    setAll('d-bal-el', toBnNum(Math.max(0, entEl - elTaken)));

    if (idEn && _lastLeaveEntEmpId !== idEn) {
        _lastLeaveEntEmpId = idEn;
        fetchLeaveRegisterEntitlement(false);
    }

    // Notices LL-1, LL-2, LL-3
    const nAbsent = document.getElementById('notice_absent_date').value || '........................';
    const nIssue = document.getElementById('notice_issue_date').value || getTodayBn();
    const nTrack = document.getElementById('notice_tracking_no').value || '-';

    setAll('d-absent-date', nAbsent);
    setAll('d-notice-date', nIssue);
    setAll('d-notice-tr', nTrack);

    // -------------------------------------------------------------
    // AUTOMATIC QR CODE GENERATION ENCODING APPLICATION DETAILS
    // -------------------------------------------------------------
    // Structured data with concise and high-clarity key-value pairs for ultra-sharp scanning
    const qrDataText = `FAIR POLY LTD. - EMPLOYEE VERIFICATION\nID: ${idEn} (${idBn})\nName: ${nameEn} (${nameBn})\nDesignation: ${designationBn}\nSection: ${sectionBn}\nJoining Date: ${joiningBn}\nFather: ${fatherBn}\nMother: ${motherBn}\nNID: ${nid}\nBlood Group: ${blood || 'N/A'}\nMobile: ${mobile}\nAddress: ${presVillage}, Savar, Dhaka`;
    
    const qrImg = document.getElementById('idCardQrImg');
    if (qrImg) {
        qrImg.src = `/api/qrcode?text=${encodeURIComponent(qrDataText)}`;
    }

    updateConfirmationLetter();
    updateLeaveApplicationForm();
}

// ---------------------------------------------------------------------
// FORM 16: LEAVE APPLICATION & TEAR-OFF LEAVE PASS (ছুটির আবেদন পত্র)
// + CUSTOM EDITOR, DIRECT ON-PAGE EDIT MODE & TEMPLATE SAVE
// ---------------------------------------------------------------------
let _lastLeaveAppEmpId = null;
let _laDirectEditActive = false;
let _laTemplateLoaded = false;

const LA_DEFAULT_TEMPLATE = {
    company_name: 'ফেয়ার পলি লিঃ',
    company_address: 'কান্দী বোলিয়ারপুর, টানারী রোড, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।',
    doc_title: 'ছুটির আবেদন',
    office_head: 'অফিস কর্তৃক পূরণীয়',
    pass_title: 'ছুটির ছাড়পত্র (অফিস কপি / কর্মী কপি)',
    declaration: 'অনাকাঙ্ক্ষিত কোন ঘটনা উৎপত্তি না হলে আমি মঞ্জুরকৃত ছুটি বর্ধিত করার জন্য পুনরায় আবেদন করব না।',
    note_1: '“অসুস্থতাজনিত” ২ দিনের বেশি ছুটির ক্ষেত্রে চিকিৎসা পত্রের ফটোকপি সংযুক্ত করতে হবে।',
    note_2: 'ছুটির ছাড়পত্র ব্যতিরেকে আবেদনকারীকে কার্যালয় ত্যাগ না করার জন্য জানানো যাচ্ছে।',
    sig_applicant: 'আবেদনকারীর স্বাক্ষর',
    sig_hr: 'এইচ আর এন্ড কমপ্লায়েন্স স্বাক্ষর',
    sig_rec: 'সুপারিশকারীঃ',
    rec_note: 'আমি এ বিষয়ে নিশ্চিত করছি যে, সংশ্লিষ্ট ব্যক্তির ছুটিতে থাকাকালীন কাজ ব্যাহত হবে না।',
    sig_dept: 'বিভাগীয় প্রধানঃ',
    sig_approve: 'অনুমোদনকারীঃ',
    pass_sig_approve: 'এইচ আর এন্ড কমপ্লায়েন্স / অনুমোদনকারী',
    quota_cl: 10,
    quota_sl: 14,
    quota_el: 18,
    font_size: '13',
    show_pass: true,
    custom_labels: {}
};

function _isoToBnDateSlash(isoStr) {
    if (!isoStr) return '';
    const m = String(isoStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return toBnNum(isoStr);
    return `${toBnNum(m[3])}/${toBnNum(m[2])}/${toBnNum(m[1])}`;
}

async function loadLeaveFormTemplate() {
    try {
        const res = await fetch('/api/leave-form-template');
        const data = await res.json();
        if (data.success) {
            _laTemplateLoaded = true;
            const cfg = Object.assign({}, LA_DEFAULT_TEMPLATE, data.config || {});
            _fillLeaveCustomizerInputs(cfg);
            applyLeaveFormTemplateToDom(cfg.custom_labels || {});
        }
    } catch (e) {
        console.error('Error loading leave form template:', e);
    }
}

function _fillLeaveCustomizerInputs(cfg) {
    const map = {
        laTplCompany: cfg.company_name,
        laTplAddress: cfg.company_address,
        laTplTitle: cfg.doc_title,
        laTplOfficeHead: cfg.office_head,
        laTplPassTitle: cfg.pass_title,
        laTplDeclaration: cfg.declaration,
        laTplNote1: cfg.note_1,
        laTplNote2: cfg.note_2,
        laTplSigHr: cfg.sig_hr,
        laTplSigRec: cfg.sig_rec,
        laTplSigDept: cfg.sig_dept,
        laTplSigApprove: cfg.sig_approve,
        laTplPassApprove: cfg.pass_sig_approve,
        laQuotaCl: cfg.quota_cl,
        laQuotaSl: cfg.quota_sl,
        laQuotaEl: cfg.quota_el,
        laTplFontSize: String(cfg.font_size || '13')
    };
    Object.keys(map).forEach(id => {
        const el = document.getElementById(id);
        if (el && map[id] !== undefined && map[id] !== null) el.value = map[id];
    });
    const chkPass = document.getElementById('laTplShowPass');
    if (chkPass) chkPass.checked = (cfg.show_pass !== false);
}

function applyLeaveFormTemplateToDom(extraLabels) {
    const getV = (id, def) => {
        const el = document.getElementById(id);
        return (el && el.value !== undefined) ? el.value : def;
    };
    const setT = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined) el.textContent = val;
    };

    setT('laCompanyNameView', getV('laTplCompany', LA_DEFAULT_TEMPLATE.company_name));
    setT('laAddressView', getV('laTplAddress', LA_DEFAULT_TEMPLATE.company_address));
    setT('laDocTitleView', getV('laTplTitle', LA_DEFAULT_TEMPLATE.doc_title));
    setT('laOfficeHeadView', getV('laTplOfficeHead', LA_DEFAULT_TEMPLATE.office_head));
    setT('laPassTitleView', getV('laTplPassTitle', LA_DEFAULT_TEMPLATE.pass_title));
    setT('laDeclarationView', getV('laTplDeclaration', LA_DEFAULT_TEMPLATE.declaration));
    setT('laNote1View', getV('laTplNote1', LA_DEFAULT_TEMPLATE.note_1));
    setT('laNote2View', getV('laTplNote2', LA_DEFAULT_TEMPLATE.note_2));
    setT('laSigHrView', getV('laTplSigHr', LA_DEFAULT_TEMPLATE.sig_hr));
    setT('laSigRecView', getV('laTplSigRec', LA_DEFAULT_TEMPLATE.sig_rec));
    setT('laSigDeptView', getV('laTplSigDept', LA_DEFAULT_TEMPLATE.sig_dept));
    setT('laSigApproveView', getV('laTplSigApprove', LA_DEFAULT_TEMPLATE.sig_approve));
    setT('laPassApproveView', getV('laTplPassApprove', LA_DEFAULT_TEMPLATE.pass_sig_approve));

    // Apply custom direct-edited labels (if any)
    if (extraLabels && typeof extraLabels === 'object') {
        Object.keys(extraLabels).forEach(k => {
            const el = document.querySelector(`#doc-leave-application [data-la-editable="${k}"]`);
            if (el && extraLabels[k]) el.textContent = extraLabels[k];
        });
    }

    // Font size
    const fs = parseFloat(getV('laTplFontSize', '13')) || 13;
    const leftCol = document.getElementById('laLeftCol');
    if (leftCol) leftCol.style.fontSize = `${fs}px`;

    // Show / hide Tear-Off Leave Pass
    const showPass = document.getElementById('laTplShowPass')?.checked !== false;
    const tearWrap = document.getElementById('laTearOffSection');
    if (tearWrap) tearWrap.style.display = showPass ? 'block' : 'none';

    syncLeaveAppPreview();
}

function toggleLeaveAppCustomizer() {
    const panel = document.getElementById('laCustomizerPanel');
    const btn = document.getElementById('btnLaCustomizer');
    if (!panel) return;
    const open = (panel.style.display === 'none' || !panel.style.display);
    panel.style.display = open ? 'block' : 'none';
    if (btn) {
        btn.style.background = open ? '#0f172a' : '#0f766e';
        btn.innerHTML = open ? '✖️ প্যানেল বন্ধ করুন' : '⚙️ ফরম মডিফাই প্যানেল';
    }
}

function toggleLeaveAppDirectEdit() {
    const page = document.getElementById('doc-leave-application');
    const banner = document.getElementById('laDirectEditBanner');
    const btn = document.getElementById('btnLaDirectEdit');
    if (!page) return;

    _laDirectEditActive = !_laDirectEditActive;
    page.classList.toggle('la-edit-mode', _laDirectEditActive);
    page.querySelectorAll('[data-la-editable]').forEach(el => {
        el.setAttribute('contenteditable', _laDirectEditActive ? 'true' : 'false');
    });
    if (banner) banner.style.display = _laDirectEditActive ? 'flex' : 'none';
    if (btn) {
        btn.style.background = _laDirectEditActive ? '#15803d' : '#2563eb';
        btn.innerHTML = _laDirectEditActive ? '✓ সরাসরি এডিট চালু (বন্ধ করুন)' : '✏️ সরাসরি ফরম এডিট';
    }

    // Sync any direct edits back into customizer inputs when turning off edit mode
    if (!_laDirectEditActive) {
        _syncDirectEditsBackToInputs();
    }
}

function _syncDirectEditsBackToInputs() {
    const pairMap = {
        laCompanyNameView: 'laTplCompany',
        laAddressView: 'laTplAddress',
        laDocTitleView: 'laTplTitle',
        laOfficeHeadView: 'laTplOfficeHead',
        laPassTitleView: 'laTplPassTitle',
        laDeclarationView: 'laTplDeclaration',
        laNote1View: 'laTplNote1',
        laNote2View: 'laTplNote2',
        laSigHrView: 'laTplSigHr',
        laSigRecView: 'laTplSigRec',
        laSigDeptView: 'laTplSigDept',
        laSigApproveView: 'laTplSigApprove',
        laPassApproveView: 'laTplPassApprove'
    };
    Object.keys(pairMap).forEach(viewId => {
        const vEl = document.getElementById(viewId);
        const iEl = document.getElementById(pairMap[viewId]);
        if (vEl && iEl) iEl.value = (vEl.textContent || '').trim();
    });
}

function onLeaveTypeChipClick(type) {
    const chk = document.getElementById(`laChk${type}`);
    if (chk) {
        chk.checked = !chk.checked;
        onLaTypeChecksChange();
    }
}

function getLaSelectedTypesAndBreakdown() {
    const order = ['CL', 'SL', 'EL', 'ML'];
    const selected = order.filter(k => document.getElementById(`laChk${k}`)?.checked);
    const totalDays = parseInt(toEnNum(document.getElementById('laDaysInput')?.value || '0'), 10) || 0;
    const breakdown = {};
    if (selected.length === 1) {
        breakdown[selected[0]] = totalDays || 1;
    } else if (selected.length > 1) {
        selected.forEach(k => {
            const v = parseInt(document.getElementById(`laSplit${k}`)?.value || '0', 10) || 0;
            if (v > 0) breakdown[k] = v;
        });
    }
    const canonType = selected.join('+');
    const sumDays = selected.length > 1 ? Object.values(breakdown).reduce((a, b) => a + b, 0) : totalDays;
    return { selected, leaveType: canonType, breakdown, totalDays: sumDays || totalDays };
}

function onLaTypeChecksChange(autoDistribute = true) {
    const order = ['CL', 'SL', 'EL', 'ML'];
    const selected = order.filter(k => document.getElementById(`laChk${k}`)?.checked);
    const box = document.getElementById('laSplitDaysBox');
    if (box) box.style.display = selected.length > 1 ? 'flex' : 'none';
    order.forEach(k => {
        const w = document.getElementById(`laSplitWrap${k}`);
        if (w) w.style.display = (selected.length > 1 && selected.includes(k)) ? 'inline-flex' : 'none';
    });
    if (selected.length > 1 && autoDistribute) {
        const tot = Math.max(selected.length, parseInt(toEnNum(document.getElementById('laDaysInput')?.value || '0'), 10) || selected.length);
        const curSum = selected.reduce((acc, k) => acc + (parseInt(document.getElementById(`laSplit${k}`)?.value || '0', 10) || 0), 0);
        if (curSum !== tot) {
            let rem = tot;
            selected.forEach((k, idx) => {
                const inp = document.getElementById(`laSplit${k}`);
                if (!inp) return;
                if (idx === selected.length - 1) {
                    inp.value = Math.max(1, rem);
                } else {
                    const share = Math.max(1, Math.floor(tot / selected.length));
                    inp.value = share;
                    rem -= share;
                }
            });
        }
    }
    syncLeaveAppPreview();
}

function onLaSplitInputChange() {
    const order = ['CL', 'SL', 'EL', 'ML'];
    const selected = order.filter(k => document.getElementById(`laChk${k}`)?.checked);
    if (selected.length > 1) {
        const sum = selected.reduce((acc, k) => acc + (parseInt(document.getElementById(`laSplit${k}`)?.value || '0', 10) || 0), 0);
        const daysIn = document.getElementById('laDaysInput');
        if (daysIn && sum > 0) daysIn.value = toBnNum(sum);
    }
    syncLeaveAppPreview();
}

async function saveLeaveFormTemplate() {
    _syncDirectEditsBackToInputs();
    const getV = (id, def) => {
        const el = document.getElementById(id);
        return (el && el.value !== undefined) ? el.value.trim() : def;
    };

    // Capture any custom direct-edited static labels on the page
    const customLabels = {};
    ['lbl_1', 'lbl_2', 'lbl_3', 'lbl_4', 'lbl_5', 'lbl_6', 'lbl_7', 'lbl_8', 'lbl_9', 'lbl_reject', 'table_banner', 'sig_applicant', 'rec_note', 'pass_sig_applicant'].forEach(key => {
        const el = document.querySelector(`#doc-leave-application [data-la-editable="${key}"]`);
        if (el) customLabels[key] = (el.textContent || '').trim();
    });

    const cfg = {
        company_name: getV('laTplCompany', LA_DEFAULT_TEMPLATE.company_name),
        company_address: getV('laTplAddress', LA_DEFAULT_TEMPLATE.company_address),
        doc_title: getV('laTplTitle', LA_DEFAULT_TEMPLATE.doc_title),
        office_head: getV('laTplOfficeHead', LA_DEFAULT_TEMPLATE.office_head),
        pass_title: getV('laTplPassTitle', LA_DEFAULT_TEMPLATE.pass_title),
        declaration: getV('laTplDeclaration', LA_DEFAULT_TEMPLATE.declaration),
        note_1: getV('laTplNote1', LA_DEFAULT_TEMPLATE.note_1),
        note_2: getV('laTplNote2', LA_DEFAULT_TEMPLATE.note_2),
        sig_hr: getV('laTplSigHr', LA_DEFAULT_TEMPLATE.sig_hr),
        sig_rec: getV('laTplSigRec', LA_DEFAULT_TEMPLATE.sig_rec),
        sig_dept: getV('laTplSigDept', LA_DEFAULT_TEMPLATE.sig_dept),
        sig_approve: getV('laTplSigApprove', LA_DEFAULT_TEMPLATE.sig_approve),
        pass_sig_approve: getV('laTplPassApprove', LA_DEFAULT_TEMPLATE.pass_sig_approve),
        quota_cl: parseInt(getV('laQuotaCl', '10'), 10) || 10,
        quota_sl: parseInt(getV('laQuotaSl', '14'), 10) || 14,
        quota_el: parseInt(getV('laQuotaEl', '18'), 10) || 18,
        font_size: getV('laTplFontSize', '13'),
        show_pass: document.getElementById('laTplShowPass')?.checked !== false,
        custom_labels: customLabels
    };

    try {
        const res = await fetch('/api/leave-form-template', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config: cfg })
        });
        const data = await res.json();
        alert(data.success ? `✅ ${data.message}` : `⚠️ সেভ করতে সমস্যা হয়েছে।`);
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function resetLeaveFormTemplate() {
    if (!confirm('ছুটির ফরমটি কি আবার মূল ডিফল্ট ডিজাইনে ফিরিয়ে আনবেন?')) return;
    try {
        const res = await fetch('/api/leave-form-template', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reset: true })
        });
        const data = await res.json();
        _fillLeaveCustomizerInputs(LA_DEFAULT_TEMPLATE);
        // Restore default labels
        const defLabels = {
            lbl_1: '১। আবেদনকারীর নামঃ', lbl_2: '২। কার্ড নাম্বারঃ', lbl_3: '৩। পদবীঃ',
            lbl_4: '৪। সেকশন/বিভাগঃ', lbl_5: '৫। যোগদানের তারিখঃ', lbl_6: '৬। ছুটির ধরনঃ',
            lbl_7: '৭। ছুটির তারিখঃ', lbl_8: '৮। ছুটির কারণঃ', lbl_9: '৯। ছুটিকালীন ঠিকানাঃ',
            lbl_reject: 'ছুটি অনুমোদন না হওয়ার কারণঃ', table_banner: 'চলতি বছরের ছুটির হিসাব',
            sig_applicant: 'আবেদনকারীর স্বাক্ষর', pass_sig_applicant: 'আবেদনকারীর স্বাক্ষর',
            rec_note: LA_DEFAULT_TEMPLATE.rec_note
        };
        applyLeaveFormTemplateToDom(defLabels);
        ['laOvName', 'laOvId', 'laOvDesig', 'laOvSec', 'laOvJoin', 'laTakenCl', 'laTakenSl', 'laTakenEl'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        updateAllDocumentsFromForm();
        alert(data.success ? `✅ ${data.message}` : '✅ ডিফল্ট রিসেট সম্পন্ন হয়েছে।');
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function saveLeaveAppToEmployee(mode = 'Approved') {
    const empId = (document.getElementById('emp_id_en')?.value || '').trim();
    const { selected, leaveType, breakdown, totalDays } = getLaSelectedTypesAndBreakdown();
    const fromDate = (document.getElementById('laFromDateInput')?.value || '').trim();
    const toDate = (document.getElementById('laToDateInput')?.value || fromDate).trim();
    const reason = (document.getElementById('laReasonInput')?.value || '').trim();
    const leaveAddress = (document.getElementById('laAddressInput')?.value || '').trim();
    const rejectReason = (document.getElementById('laRejectReasonInput')?.value || '').trim();
    const reqStatus = (mode === 'Pending') ? 'Pending' : 'Approved';

    if (!empId) {
        alert('⚠️ অনুগ্রহ করে আগে একজন কর্মী নির্বাচন করুন।');
        return;
    }
    if (!selected.length || !fromDate) {
        alert('⚠️ ছুটি জমা দিতে অনুগ্রহ করে অন্তত একটি "ছুটির ধরন (CL/EL/SL/ML)" এবং "ছুটির শুরু (From)" তারিখ দিন।');
        return;
    }
    if (selected.length > 1 && Object.keys(breakdown).length === 0) {
        alert('⚠️ সম্মিলিত ছুটির প্রতিটি ধরনে কত দিন হবে তা লিখুন।');
        return;
    }

    try {
        const res = await fetch('/api/leave-form/save-to-employee', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                emp_id: empId,
                leave_type: leaveType,
                breakdown: breakdown,
                from_date: fromDate,
                to_date: toDate,
                days: totalDays || 0,
                reason: reason,
                leave_address: leaveAddress,
                reject_reason: rejectReason,
                status: reqStatus
            })
        });
        const data = await res.json();
        if (data.success) {
            if (data.entitlement) {
                currentLeaveEntitlement = data.entitlement;
            }
            _syncEmployeeLeaveCache(data);
            // Refresh dashboard/badges silently in background
            refreshLeaveBadgesSilent();
            alert(data.message);
        } else {
            alert(`⚠️ ${data.message || 'সেভ করা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

function updateLeaveApplicationForm() {
    if (!_laTemplateLoaded) {
        loadLeaveFormTemplate();
    }
    const idEn = (document.getElementById('emp_id_en')?.value || '').trim();
    const appDateIn = document.getElementById('laAppDateInput');
    const addrIn = document.getElementById('laAddressInput');
    const reasonIn = document.getElementById('laReasonInput');
    const typeSel = document.getElementById('laTypeSelect');
    const fromIn = document.getElementById('laFromDateInput');
    const toIn = document.getElementById('laToDateInput');
    const daysIn = document.getElementById('laDaysInput');
    const rejectIn = document.getElementById('laRejectReasonInput');

    // Reset auto-filled employee-specific inputs when switching to a different employee
    if (_lastLeaveAppEmpId !== idEn) {
        _lastLeaveAppEmpId = idEn;
        if (appDateIn) appDateIn.value = getTodayBn().replace(/\./g, '/');

        const vill = (document.getElementById('perm_village_bn')?.value || document.getElementById('pres_village_bn')?.value || '').trim();
        const thana = (document.getElementById('perm_thana_bn')?.value || document.getElementById('pres_thana_bn')?.value || '').trim();
        const dist = (document.getElementById('perm_dist_bn')?.value || document.getElementById('pres_dist_bn')?.value || '').trim();
        const addrParts = [vill, thana, dist].filter(Boolean);
        if (addrIn) addrIn.value = addrParts.join(', ');

        if (reasonIn) reasonIn.value = (document.getElementById('leave_reason')?.value || '').trim();
        ['CL', 'SL', 'EL', 'ML'].forEach(k => {
            const c = document.getElementById(`laChk${k}`); if (c) c.checked = false;
            const s = document.getElementById(`laSplit${k}`); if (s) s.value = '0';
        });
        const sb = document.getElementById('laSplitDaysBox'); if (sb) sb.style.display = 'none';
        if (fromIn) fromIn.value = '';
        if (toIn) toIn.value = '';
        if (daysIn) daysIn.value = '';
        if (rejectIn) rejectIn.value = '';
        // Clear per-employee overrides when switching employee
        ['laOvName', 'laOvId', 'laOvDesig', 'laOvSec', 'laOvJoin', 'laTakenCl', 'laTakenSl', 'laTakenEl'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
    }

    syncLeaveAppPreview();
}

function onLeaveAppDateRangeChange() {
    const fromVal = document.getElementById('laFromDateInput')?.value || '';
    const toVal = document.getElementById('laToDateInput')?.value || '';
    const daysIn = document.getElementById('laDaysInput');
    if (fromVal && toVal && daysIn) {
        const d1 = new Date(fromVal + 'T00:00:00');
        const d2 = new Date(toVal + 'T00:00:00');
        if (!isNaN(d1.getTime()) && !isNaN(d2.getTime()) && d2 >= d1) {
            const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
            daysIn.value = toBnNum(diffDays);
        }
    } else if (fromVal && !toVal && daysIn && !daysIn.value) {
        daysIn.value = '১';
    }
    onLaTypeChecksChange(true);
}

function clearLeaveAppCustomFields() {
    ['laAppDateInput', 'laFromDateInput', 'laToDateInput', 'laDaysInput', 'laReasonInput', 'laAddressInput', 'laRejectReasonInput',
     'laOvName', 'laOvId', 'laOvDesig', 'laOvSec', 'laOvJoin', 'laTakenCl', 'laTakenSl', 'laTakenEl'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    ['CL', 'SL', 'EL', 'ML'].forEach(k => {
        const c = document.getElementById(`laChk${k}`); if (c) c.checked = false;
        const s = document.getElementById(`laSplit${k}`); if (s) s.value = '0';
    });
    const sb = document.getElementById('laSplitDaysBox'); if (sb) sb.style.display = 'none';
    syncLeaveAppPreview();
}

function syncLeaveAppPreview() {
    const appDate = (document.getElementById('laAppDateInput')?.value || '').trim();
    const { selected, breakdown } = getLaSelectedTypesAndBreakdown();
    const fromIso = (document.getElementById('laFromDateInput')?.value || '').trim();
    const toIso = (document.getElementById('laToDateInput')?.value || '').trim();
    const daysVal = (document.getElementById('laDaysInput')?.value || '').trim();
    const reasonVal = (document.getElementById('laReasonInput')?.value || '').trim();
    const addrVal = (document.getElementById('laAddressInput')?.value || '').trim();
    const rejectVal = (document.getElementById('laRejectReasonInput')?.value || '').trim();

    const fromBn = _isoToBnDateSlash(fromIso);
    const toBn = _isoToBnDateSlash(toIso || fromIso);

    const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    let passDaysDisp = daysVal ? toBnNum(daysVal) : '';
    if (selected.length > 1 && Object.keys(breakdown).length > 1) {
        const bdTxt = Object.entries(breakdown).map(([k, v]) => `${k}: ${toBnNum(v)}`).join(' + ');
        passDaysDisp = `${passDaysDisp} (${bdTxt})`;
    }

    setTxt('laDateText', appDate);
    setTxt('laFromText', fromBn);
    setTxt('laToText', toBn);
    setTxt('laReasonText', reasonVal);
    setTxt('laAddressText', addrVal);
    setTxt('laPassFromText', fromBn);
    setTxt('laPassToText', toBn);
    setTxt('laPassDaysText', passDaysDisp);
    setTxt('laRejectText', rejectVal);

    // Optional employee info overrides (if typed in Customizer Panel)
    const ovName = (document.getElementById('laOvName')?.value || '').trim();
    const ovId = (document.getElementById('laOvId')?.value || '').trim();
    const ovDesig = (document.getElementById('laOvDesig')?.value || '').trim();
    const ovSec = (document.getElementById('laOvSec')?.value || '').trim();
    const ovJoin = (document.getElementById('laOvJoin')?.value || '').trim();
    if (ovName) { setTxt('laEmpNameView', ovName); setTxt('laPassNameView', ovName); }
    if (ovId) { setTxt('laEmpIdView', ovId); setTxt('laPassIdView', ovId); }
    if (ovDesig) setTxt('laEmpDesigView', ovDesig);
    if (ovSec) setTxt('laEmpSecView', ovSec);
    if (ovJoin) setTxt('laEmpJoinView', ovJoin);

    // Leave Quota & Taken/Balance calculation (supports custom quota & custom taken override)
    const qCl = parseInt(document.getElementById('laQuotaCl')?.value, 10);
    const qSl = parseInt(document.getElementById('laQuotaSl')?.value, 10);
    const qEl = parseInt(document.getElementById('laQuotaEl')?.value, 10);
    const quotaCl = isNaN(qCl) ? 10 : qCl;
    const quotaSl = isNaN(qSl) ? 14 : qSl;
    const quotaEl = isNaN(qEl) ? 18 : qEl;

    const rawTCl = document.getElementById('laTakenCl')?.value;
    const rawTSl = document.getElementById('laTakenSl')?.value;
    const rawTEl = document.getElementById('laTakenEl')?.value;
    const takenCl = (rawTCl !== '' && rawTCl !== undefined && !isNaN(parseInt(rawTCl, 10)))
        ? parseInt(rawTCl, 10)
        : (parseInt(toEnNum(document.getElementById('leave_cl_taken')?.value || '0'), 10) || 0);
    const takenSl = (rawTSl !== '' && rawTSl !== undefined && !isNaN(parseInt(rawTSl, 10)))
        ? parseInt(rawTSl, 10)
        : (parseInt(toEnNum(document.getElementById('leave_sl_taken')?.value || '0'), 10) || 0);
    const takenEl = (rawTEl !== '' && rawTEl !== undefined && !isNaN(parseInt(rawTEl, 10)))
        ? parseInt(rawTEl, 10)
        : (parseInt(toEnNum(document.getElementById('leave_el_taken')?.value || '0'), 10) || 0);

    document.querySelectorAll('#doc-leave-application .la-q-cl').forEach(el => { el.textContent = toBnNum(quotaCl); });
    document.querySelectorAll('#doc-leave-application .la-q-sl').forEach(el => { el.textContent = toBnNum(quotaSl); });
    document.querySelectorAll('#doc-leave-application .la-q-el').forEach(el => { el.textContent = toBnNum(quotaEl); });
    document.querySelectorAll('#doc-leave-application .la-t-cl').forEach(el => { el.textContent = toBnNum(takenCl); });
    document.querySelectorAll('#doc-leave-application .la-t-sl').forEach(el => { el.textContent = toBnNum(takenSl); });
    document.querySelectorAll('#doc-leave-application .la-t-el').forEach(el => { el.textContent = toBnNum(takenEl); });
    document.querySelectorAll('#doc-leave-application .la-b-cl').forEach(el => { el.textContent = toBnNum(Math.max(0, quotaCl - takenCl)); });
    document.querySelectorAll('#doc-leave-application .la-b-sl').forEach(el => { el.textContent = toBnNum(Math.max(0, quotaSl - takenSl)); });
    document.querySelectorAll('#doc-leave-application .la-b-el').forEach(el => { el.textContent = toBnNum(Math.max(0, quotaEl - takenEl)); });

    document.querySelectorAll('#doc-leave-application .la-type-chip').forEach(chip => {
        const t = chip.getAttribute('data-la-type');
        chip.classList.toggle('selected', selected.includes(t));
    });
}

// ---------------------------------------------------------------------
// CONFIRMATION LETTER (৩ মাস / ৬ মাস শিক্ষানবিশ হইতে স্থায়ীকরণ পত্র)
// ---------------------------------------------------------------------
function parseJoiningDateForConfirmation(raw) {
    if (!raw) return null;
    const en = toEnNum(String(raw)).trim();
    const parts = en.split(/[.\/\-]/).map(p => parseInt(p, 10));
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    let d, m, y;
    if (parts[0] > 1900) {
        y = parts[0]; m = parts[1]; d = parts[2];
    } else {
        d = parts[0]; m = parts[1]; y = parts[2];
        if (y < 100) y += 2000;
    }
    const dt = new Date(y, m - 1, d);
    return isNaN(dt.getTime()) ? null : dt;
}

function updateConfirmationLetter() {
    const opt3 = document.getElementById('confOpt3M');
    const opt6 = document.getElementById('confOpt6M');
    const months = (opt3 && opt3.checked) ? 3 : 6;

    // Highlight active radio label border
    if (opt3 && opt3.parentElement) {
        opt3.parentElement.style.borderColor = (months === 3) ? '#2563eb' : '#cbd5e1';
        opt3.parentElement.style.color = (months === 3) ? '#1e40af' : '#0f172a';
        opt3.parentElement.style.background = (months === 3) ? '#eff6ff' : '#ffffff';
    }
    if (opt6 && opt6.parentElement) {
        opt6.parentElement.style.borderColor = (months === 6) ? '#2563eb' : '#cbd5e1';
        opt6.parentElement.style.color = (months === 6) ? '#1e40af' : '#0f172a';
        opt6.parentElement.style.background = (months === 6) ? '#eff6ff' : '#ffffff';
    }

    const durationEl = document.getElementById('confDurationText');
    if (durationEl) {
        durationEl.textContent = (months === 3) ? '৩ মাস' : '৬ মাস';
    }

    const bnMonths = [
        'জানুয়ারী', 'ফেব্রুয়ারী', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
        'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
    ];

    const joinRaw = (document.getElementById('joining_date_en')?.value || document.getElementById('joining_date_bn')?.value || '').trim();
    const joinDt = parseJoiningDateForConfirmation(joinRaw);

    let issueStr = getTodayBn();
    let effStr = getTodayBn();
    let effMonthStr = bnMonths[new Date().getMonth()];

    if (joinDt) {
        const effDt = new Date(joinDt.getFullYear(), joinDt.getMonth() + months, joinDt.getDate());
        const issueDt = new Date(effDt.getTime() - 86400000);
        const fmtBn = (dt) => {
            const dd = String(dt.getDate()).padStart(2, '0');
            const mm = String(dt.getMonth() + 1).padStart(2, '0');
            const yyyy = dt.getFullYear();
            return toBnNum(`${dd}/${mm}/${yyyy}`);
        };
        issueStr = fmtBn(issueDt);
        effStr = fmtBn(effDt);
        effMonthStr = bnMonths[effDt.getMonth()];
    }

    const issueInput = document.getElementById('confIssueDateInput');
    const effInput = document.getElementById('confEffectiveDateInput');
    const monthInput = document.getElementById('confEffectiveMonthInput');
    if (issueInput) issueInput.value = issueStr;
    if (effInput) effInput.value = effStr;
    if (monthInput) monthInput.value = effMonthStr;

    syncConfirmationCustomFields();

    // Salary structure for confirmation letter
    let grade = document.getElementById('grade')?.value || '৪';
    let gross = parseFloat(document.getElementById('gross_salary')?.value) || 12500;
    const useG26Conf = isGazette2026JoinDate();

    // If employee is currently Trainee, confirmation upgrades to Grade 4 permanent scale
    if (useG26Conf) {
        if (grade === 'ট্রেনি' || gross <= 13505) {
            grade = '৪';
            gross = 17000;
        }
    } else if (grade === 'ট্রেনি' || gross <= 9875) {
        grade = '৪';
        gross = 12500;
    }

    const medical = useG26Conf ? 1000 : 750;
    const conveyance = useG26Conf ? 730 : 450;
    const food = useG26Conf ? 1500 : 1250;
    const allowances = medical + conveyance + food;
    let basic = Math.round((gross - allowances) / 1.5);
    let houseRent = Math.round(basic * 0.5);
    const sum = basic + houseRent + allowances;
    if (sum !== gross) {
        houseRent += (gross - sum);
    }

    const setEl = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };
    setEl('confGrade', toBnNum(grade));
    setEl('confBasic', toBnNum(basic));
    setEl('confHouseRent', toBnNum(houseRent));
    setEl('confMedical', toBnNum(medical));
    setEl('confConveyance', toBnNum(conveyance));
    setEl('confFood', toBnNum(food));
    setEl('confGross', toBnNum(gross));
}

function syncConfirmationCustomFields() {
    const issueVal = document.getElementById('confIssueDateInput')?.value || '';
    const effVal = document.getElementById('confEffectiveDateInput')?.value || '';
    const monthVal = document.getElementById('confEffectiveMonthInput')?.value || '';

    const elLetterDate = document.getElementById('confLetterDate');
    const elEffDate = document.getElementById('confEffectiveDateText');
    const elEffMonth = document.getElementById('confEffectiveMonthText');

    if (elLetterDate) elLetterDate.textContent = issueVal;
    if (elEffDate) elEffDate.textContent = effVal;
    if (elEffMonth) elEffMonth.textContent = monthVal;
}

function setAll(cls, text) {
    document.querySelectorAll('.' + cls).forEach(el => el.textContent = text);
}

// ---------------------------------------------------------------------
// 9. DATABASE CRUD OPERATIONS
// ---------------------------------------------------------------------

async function fetchEmployees() {
    try {
        const res = await fetch('/api/employees');
        const data = await res.json();
        if (data.success) {
            allEmployees = data.employees;
            document.getElementById('empTotalCount').textContent = allEmployees.length;
            populateDepartmentFilters();
            if (allEmployees.length > 0 && !currentEmployee) {
                loadEmployee(allEmployees[0]);
            }
        }
    } catch (e) {
        console.error('Error fetching employees:', e);
    }
}

function loadEmployee(emp) {
    currentEmployee = emp;
    const fields = [
        'emp_id_en', 'emp_id_bn', 'name_bn', 'name_en', 'father_bn', 'father_en', 'father_occ',
        'mother_bn', 'mother_occ', 'spouse_bn', 'spouse_occ', 'joining_date_bn', 'joining_date_en',
        'designation_bn', 'designation_en', 'grade', 'gross_salary', 'section_bn', 'section_en',
        'line_no', 'perm_village_bn', 'perm_post_bn', 'perm_thana_bn', 'perm_dist_bn',
        'pres_village_bn', 'pres_village_en', 'pres_post_bn', 'pres_thana_bn', 'pres_dist_bn',
        'dob', 'gender', 'religion', 'nationality', 'nid_no', 'marital_status', 'children_count',
        'education', 'experience_years', 'prev_company', 'emergency_mobile',
        'height_feet', 'height_inch', 'weight_kg', 'id_mark', 'blood_group',
        'increment_pct', 'increment_effective',
        'leave_cl_taken', 'leave_sl_taken', 'leave_el_taken', 'leave_start_date',
        'notice_type', 'notice_absent_date', 'notice_issue_date', 'notice_tracking_no',
        'separation_date', 'separation_reason', 'last_month_days', 'el_balance_days',
        'notice_pay_days', 'settlement_deduction', 'rfid_card_no'
    ];

    fields.forEach(f => {
        const el = document.getElementById(f);
        if (el) {
            el.value = emp[f] !== null && emp[f] !== undefined ? emp[f] : '';
        }
    });

    const nameDup = document.getElementById('name_en_dup');
    if (nameDup) nameDup.value = emp.name_en || '';
    const desigDup = document.getElementById('designation_display');
    if (desigDup) desigDup.value = emp.designation_bn || '';
    const gradeDup = document.getElementById('grade_display');
    if (gradeDup) gradeDup.value = emp.grade || '';

    // Photos
    workerPhotoData = emp.worker_photo || '';
    nomineePhotoData = emp.nominee_photo || '';
    setWorkerPhoto(workerPhotoData);
    setNomineePhoto(nomineePhotoData);

    // Appraisal data
    if (emp.appraisal_scores) {
        try {
            const parsed = JSON.parse(emp.appraisal_scores);
            if (Array.isArray(parsed)) currentAppraisalData = parsed;
        } catch(e) {}
    }
    renderAppraisalTable();

    // Leave Records (Multi-entry)
    if (emp.leave_records) {
        try {
            const parsedLeaves = JSON.parse(emp.leave_records);
            if (Array.isArray(parsedLeaves)) {
                currentLeaveRecords = parsedLeaves;
            } else {
                currentLeaveRecords = [];
            }
        } catch(e) {
            currentLeaveRecords = [];
        }
    } else {
        // Fallback: create initial entry if legacy leave numbers existed
        currentLeaveRecords = [];
        const cl = parseFloat(emp.leave_cl_taken) || 0;
        const sl = parseFloat(emp.leave_sl_taken) || 0;
        const el = parseFloat(emp.leave_el_taken) || 0;
        if (cl > 0) {
            currentLeaveRecords.push({
                id: 1, type: 'CL', days: cl, dateBn: emp.leave_start_date || '১৫.০২.২০২৬',
                startIso: '2026-02-15', endIso: '2026-02-16', reason: 'নৈমিত্তিক ছুটি', approver: 'ম্যানেজার (এইচ.আর)'
            });
        }
        if (sl > 0) {
            currentLeaveRecords.push({
                id: 2, type: 'SL', days: sl, dateBn: emp.leave_start_date || '০৫.০৪.২০২৬',
                startIso: '2026-04-05', endIso: '2026-04-07', reason: 'অসুস্থতাজনিত ছুটি', approver: 'ম্যানেজার (এইচ.আর)'
            });
        }
    }
    renderLeaveModule();

    onNoticeTypeChange(emp.notice_type || 'none');
    calculateAge();
    calculateSalary();
    calculateFinalSettlement();
    updateAllDocumentsFromForm();
}

function createNewEmployee() {
    currentEmployee = null;
    document.getElementById('masterForm').reset();
    document.getElementById('joining_date_bn').value = getTodayBn();
    document.getElementById('joining_date_en').value = getTodayIso();
    document.getElementById('religion').value = 'ইসলাম';
    document.getElementById('nationality').value = 'বাংলাদেশী';
    document.getElementById('increment_pct').value = '5';
    document.getElementById('increment_effective').value = 'সেপ্টেম্বর, ২০২৬';
    document.getElementById('blood_group').value = '';
    document.getElementById('calcAge').value = '';

    const nameDup = document.getElementById('name_en_dup');
    if (nameDup) nameDup.value = '';
    const desigDup = document.getElementById('designation_display');
    if (desigDup) desigDup.value = '';
    const gradeDup = document.getElementById('grade_display');
    if (gradeDup) gradeDup.value = '';

    workerPhotoData = '';
    nomineePhotoData = '';
    setWorkerPhoto('');
    setNomineePhoto('');

    currentLeaveRecords = [];
    renderLeaveModule();

    onGradeSelectChange('৪'); // Default Grade 4 (Assistant Operator / Helper - 12,500)
    switchTab(0);
}

async function saveEmployeeData() {
    const fields = [
        'emp_id_en', 'emp_id_bn', 'name_bn', 'name_en', 'father_bn', 'father_en', 'father_occ',
        'mother_bn', 'mother_occ', 'spouse_bn', 'spouse_occ', 'joining_date_bn', 'joining_date_en',
        'designation_bn', 'designation_en', 'grade', 'gross_salary', 'section_bn', 'section_en',
        'line_no', 'perm_village_bn', 'perm_post_bn', 'perm_thana_bn', 'perm_dist_bn',
        'pres_village_bn', 'pres_village_en', 'pres_post_bn', 'pres_thana_bn', 'pres_dist_bn',
        'dob', 'gender', 'religion', 'nationality', 'nid_no', 'marital_status', 'children_count',
        'education', 'experience_years', 'prev_company', 'emergency_mobile',
        'height_feet', 'height_inch', 'weight_kg', 'id_mark', 'blood_group',
        'increment_pct', 'increment_effective',
        'leave_cl_taken', 'leave_sl_taken', 'leave_el_taken', 'leave_start_date',
        'notice_type', 'notice_absent_date', 'notice_issue_date', 'notice_tracking_no',
        'separation_date', 'separation_reason', 'last_month_days', 'el_balance_days',
        'notice_pay_days', 'settlement_deduction', 'rfid_card_no'
    ];

    const data = {};
    fields.forEach(f => {
        const el = document.getElementById(f);
        if (el) data[f] = el.value;
    });

    data['worker_photo'] = workerPhotoData;
    data['nominee_photo'] = nomineePhotoData;
    data['appraisal_scores'] = JSON.stringify(currentAppraisalData);
    data['leave_records'] = JSON.stringify(currentLeaveRecords);
    data['gazette_year'] = (currentEmployee && currentEmployee.gazette_year)
        ? String(currentEmployee.gazette_year)
        : (isGazette2026JoinDate(data.joining_date_en, data.joining_date_bn) ? '2026' : '');

    try {
        let url = '/api/employees';
        let method = 'POST';

        if (currentEmployee && currentEmployee.id) {
            url = `/api/employees/${currentEmployee.id}`;
            method = 'PUT';
        }

        const res = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await res.json();
        if (result.success) {
            alert('সফলভাবে সংরক্ষিত হয়েছে!');
            await fetchEmployees();
            if (result.id) {
                const found = allEmployees.find(e => e.id === result.id);
                if (found) loadEmployee(found);
            }
        } else {
            alert('সংরক্ষণ ব্যর্থ হয়েছেঃ ' + result.message);
        }
    } catch (e) {
        console.error('Error saving employee:', e);
        alert('সার্ভার যোগাযোগে সমস্যা হয়েছে।');
    }
}

// ---------------------------------------------------------------------
// 10. EMPLOYEE DIRECTORY & MODAL
// ---------------------------------------------------------------------

function getEmployeeDeptName(emp) {
    return (emp.section_en || emp.section_bn || 'অন্যান্য').trim();
}

function populateDepartmentFilters() {
    const deptCounts = {};
    allEmployees.forEach(emp => {
        const dept = getEmployeeDeptName(emp);
        deptCounts[dept] = (deptCounts[dept] || 0) + 1;
    });
    const sortedDepts = Object.keys(deptCounts).sort((a, b) => a.localeCompare(b));

    const modalSel = document.getElementById('empModalDeptFilter');
    if (modalSel) {
        const prev = modalSel.value || 'all';
        let opts = `<option value="all">সকল ডিপার্টমেন্ট (${toBnNum(allEmployees.length)} জন)</option>`;
        sortedDepts.forEach(d => {
            opts += `<option value="${d}">${d} (${toBnNum(deptCounts[d])} জন)</option>`;
        });
        modalSel.innerHTML = opts;
        if (prev && Array.from(modalSel.options).some(o => o.value === prev)) {
            modalSel.value = prev;
        }
    }

    const searchSel = document.getElementById('searchDeptFilter');
    if (searchSel) {
        const prev = searchSel.value || 'all';
        let opts = `<option value="all">সকল ডিপার্টমেন্ট (${toBnNum(allEmployees.length)})</option>`;
        sortedDepts.forEach(d => {
            opts += `<option value="${d}">${d} (${toBnNum(deptCounts[d])})</option>`;
        });
        searchSel.innerHTML = opts;
        if (prev && Array.from(searchSel.options).some(o => o.value === prev)) {
            searchSel.value = prev;
        }
    }
}

function openEmployeeModal() {
    populateDepartmentFilters();
    filterEmployeeModal();
    document.getElementById('employeeModal').style.display = 'flex';
}

function filterEmployeeModal() {
    const dept = (document.getElementById('empModalDeptFilter')?.value || 'all').trim();
    const q = (document.getElementById('empModalSearchInput')?.value || '').trim().toLowerCase();

    const filtered = allEmployees.filter(emp => {
        const empDept = getEmployeeDeptName(emp);
        if (dept !== 'all' && empDept.toLowerCase() !== dept.toLowerCase()) {
            return false;
        }
        if (q) {
            const hay = [
                emp.emp_id_en, emp.emp_id_bn,
                emp.name_bn, emp.name_en,
                emp.designation_bn, emp.designation_en,
                emp.section_bn, emp.section_en
            ].join(' ').toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    const badge = document.getElementById('empModalCountBadge');
    if (badge) {
        badge.textContent = `মোট: ${toBnNum(filtered.length)} জন`;
    }
    renderEmployeeTable(filtered);
}

function closeEmployeeModal(e) {
    if (!e || e.target.id === 'employeeModal' || e.target.classList.contains('btn-close')) {
        document.getElementById('employeeModal').style.display = 'none';
    }
}

function renderEmployeeTable(list) {
    const tbody = document.getElementById('empTableBody');
    tbody.innerHTML = '';
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:18px; color:#64748b;">এই ডিপার্টমেন্ট বা সার্চে কোনো কর্মী পাওয়া যায়নি।</td></tr>`;
        return;
    }
    list.forEach(emp => {
        const tr = document.createElement('tr');
        const photoSrc = emp.worker_photo || '/static/img/default_logo.png';
        tr.innerHTML = `
            <td><strong>${emp.emp_id_bn || emp.emp_id_en}</strong></td>
            <td><img src="${photoSrc}" style="width:36px; height:42px; object-fit:cover; border-radius:4px; border:1px solid #cbd5e1;"></td>
            <td><strong>${emp.name_bn}</strong><br><small class="text-muted">${emp.name_en || ''}</small></td>
            <td>${emp.designation_bn || ''}</td>
            <td><span class="badge-tag">${emp.section_bn || emp.section_en || ''}</span></td>
            <td><strong>${toBnNum(emp.gross_salary || 0)}</strong> ৳</td>
            <td>
                <button class="btn btn-sm btn-primary" onclick="selectEmployee(${emp.id})">লোড</button>
                <button class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="deleteEmployee(${emp.id})">মুছুন</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function selectEmployee(id) {
    const emp = allEmployees.find(e => e.id === id);
    if (emp) {
        loadEmployee(emp);
        const empMod = document.getElementById('employeeModal');
        if (empMod) empMod.style.display = 'none';
        if (currentTabIndex === 18) {
            switchTab(0);
        }
    }
}

async function deleteEmployee(id) {
    if (!confirm('আপনি কি নিশ্চিতভাবে এই কর্মীর রেকর্ড মুছে ফেলতে চান?')) return;
    try {
        const res = await fetch(`/api/employees/${id}`, { method: 'DELETE' });
        const result = await res.json();
        if (result.success) {
            await fetchEmployees();
            filterEmployeeModal();
            if (currentEmployee && currentEmployee.id === id) {
                if (allEmployees.length > 0) loadEmployee(allEmployees[0]);
                else createNewEmployee();
            }
        }
    } catch (e) {
        console.error('Error deleting employee:', e);
    }
}

function onSearchDeptChange() {
    const val = document.getElementById('employeeSearch')?.value || '';
    handleSearch(val);
}

async function handleSearch(val) {
    const dropdown = document.getElementById('searchDropdown');
    if (!dropdown) return;

    val = (val || '').trim();
    const dept = (document.getElementById('searchDeptFilter')?.value || 'all').trim();

    if (!val && dept === 'all') {
        dropdown.style.display = 'none';
        return;
    }

    try {
        const params = new URLSearchParams();
        if (val) params.set('q', val);
        if (dept !== 'all') params.set('section', dept);

        const res = await fetch(`/api/employees?${params.toString()}`);
        const data = await res.json();
        if (data.success && data.employees) {
            renderSearchDropdown(data.employees, dept);
        }
    } catch (e) {
        console.error('Search error:', e);
    }
}

function renderSearchDropdown(list, dept = 'all') {
    const dropdown = document.getElementById('searchDropdown');
    if (!dropdown) return;

    if (!list || list.length === 0) {
        dropdown.innerHTML = `<div style="padding:12px; font-size:13px; color:#64748b; text-align:center;">কোনো কর্মী পাওয়া যায়নি।</div>`;
        dropdown.style.display = 'block';
        return;
    }

    const headerTitle = (dept && dept !== 'all')
        ? `${dept} ডিপার্টমেন্ট (${toBnNum(list.length)} জন)`
        : `সার্চ ফলাফল (${toBnNum(list.length)} জন)`;

    let html = `<div style="padding:8px 14px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-size:12px; font-weight:700; color:#1e40af; position:sticky; top:0;">${headerTitle}</div>`;
    const itemsToShow = (dept && dept !== 'all') ? list : list.slice(0, 20);

    itemsToShow.forEach(emp => {
        const photoSrc = emp.worker_photo || '/static/img/default_logo.png';
        const name = emp.name_bn || emp.name_en || 'নামহীন কর্মী';
        const idStr = emp.emp_id_en || emp.emp_id_bn || emp.id;
        const desig = emp.designation_bn || emp.designation_en || 'শ্রমিক';
        const sec = emp.section_bn || emp.section_en || 'উৎপাদন';

        html += `
            <div class="search-result-item" onclick="selectSearchedEmployee(${emp.id})" style="display:flex; align-items:center; gap:10px; padding:10px 14px; border-bottom:1px solid #f1f5f9; cursor:pointer; transition:background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                <img src="${photoSrc}" style="width:36px; height:36px; border-radius:4px; object-fit:cover; border:1px solid #cbd5e1;">
                <div style="flex:1;">
                    <div style="font-weight:600; font-size:13px; color:#0f172a;">${name} <span style="font-size:11px; background:#eff6ff; color:#1d4ed8; padding:1px 6px; border-radius:4px; margin-left:4px;">ID: ${idStr}</span></div>
                    <div style="font-size:11px; color:#64748b;">${desig} | ${sec}</div>
                </div>
            </div>
        `;
    });

    dropdown.innerHTML = html;
    dropdown.style.display = 'block';
}

function selectSearchedEmployee(empId) {
    const emp = allEmployees.find(e => e.id === empId);
    if (emp) {
        loadEmployee(emp);
    } else {
        fetch(`/api/employees/${empId}`).then(r => r.json()).then(data => {
            if (data.success && data.employee) loadEmployee(data.employee);
        });
    }
    const dropdown = document.getElementById('searchDropdown');
    if (dropdown) dropdown.style.display = 'none';
    const input = document.getElementById('employeeSearch');
    if (input) input.value = '';
}

// Close dropdown on outside click
document.addEventListener('click', (e) => {
    const wrapper = document.querySelector('.search-box-wrapper');
    const dropdown = document.getElementById('searchDropdown');
    if (dropdown && wrapper && !wrapper.contains(e.target)) {
        dropdown.style.display = 'none';
    }
});

function printAllDocuments() {
    document.body.classList.add('print-all-mode');
    window.print();
    setTimeout(() => {
        document.body.classList.remove('print-all-mode');
    }, 1000);
}

// ---------------------------------------------------------------------
// 12. PAYROLL & ATTENDANCE MANAGEMENT MODULE
// ---------------------------------------------------------------------

let currentPayrollRecords = [];
let displayedPayrollRecords = [];
let currentPayrollSubTab = 'salary';
let currentLiveMtdData = null;
let currentJan2027PlanData = null;

function switchPayrollSubTab(tabName) {
    currentPayrollSubTab = (tabName === 'ot' || tabName === 'summary' || tabName === 'live_mtd' || tabName === 'jan2027_inc') ? tabName : 'salary';
    const salArea = document.getElementById('salarySheetPrintArea');
    const otArea = document.getElementById('otSheetPrintArea');
    const sumArea = document.getElementById('summarySheetPrintArea');
    const mtdArea = document.getElementById('liveMtdPrintArea');
    const j27Area = document.getElementById('jan2027IncArea');

    const btnSal = document.getElementById('btnPaySubSalary');
    const btnOt = document.getElementById('btnPaySubOT');
    const btnSum = document.getElementById('btnPaySubSummary');
    const btnMtd = document.getElementById('btnPaySubLiveMtd');
    const btnJ27 = document.getElementById('btnPaySubJan2027');

    const resetBtn = (btn, theme) => {
        if (!btn) return;
        if (theme === 'teal') {
            btn.style.setProperty('background', '#f0fdfa', 'important');
            btn.style.setProperty('color', '#0f766e', 'important');
            btn.style.setProperty('border', '1.5px solid #14b8a6', 'important');
        } else if (theme === 'amber') {
            btn.style.setProperty('background', '#fef3c7', 'important');
            btn.style.setProperty('color', '#92400e', 'important');
            btn.style.setProperty('border', '1.5px solid #f59e0b', 'important');
        } else {
            btn.style.setProperty('background', '#f1f5f9', 'important');
            btn.style.setProperty('color', '#1e293b', 'important');
            btn.style.setProperty('border', '1px solid #cbd5e1', 'important');
        }
    };
    const activeBtn = (btn, bg) => {
        if (!btn) return;
        btn.style.setProperty('background', bg, 'important');
        btn.style.setProperty('color', '#ffffff', 'important');
        btn.style.setProperty('border', 'none', 'important');
    };

    if (salArea) salArea.style.display = (currentPayrollSubTab === 'salary') ? 'block' : 'none';
    if (otArea) otArea.style.display = (currentPayrollSubTab === 'ot') ? 'block' : 'none';
    if (sumArea) sumArea.style.display = (currentPayrollSubTab === 'summary') ? 'block' : 'none';
    if (mtdArea) mtdArea.style.display = (currentPayrollSubTab === 'live_mtd') ? 'block' : 'none';
    if (j27Area) j27Area.style.display = (currentPayrollSubTab === 'jan2027_inc') ? 'block' : 'none';

    // Hide duplicate saved-sheet summary/filter bars when viewing Live MTD or Jan 2027 Increment Planner
    const hideLegacyBars = (currentPayrollSubTab === 'live_mtd' || currentPayrollSubTab === 'jan2027_inc');
    const sumGrid = document.querySelector('#tab-14 .payroll-summary-grid');
    const fltBar = document.querySelector('#tab-14 .payroll-filter-bar');
    if (sumGrid) sumGrid.style.display = hideLegacyBars ? 'none' : 'grid';
    if (fltBar) fltBar.style.display = hideLegacyBars ? 'none' : 'flex';

    resetBtn(btnSal, 'slate');
    resetBtn(btnOt, 'slate');
    resetBtn(btnSum, 'slate');
    resetBtn(btnMtd, 'teal');
    resetBtn(btnJ27, 'amber');

    if (currentPayrollSubTab === 'ot') activeBtn(btnOt, '#d97706');
    else if (currentPayrollSubTab === 'summary') activeBtn(btnSum, '#059669');
    else if (currentPayrollSubTab === 'live_mtd') {
        activeBtn(btnMtd, '#0f766e');
        loadLiveMtdSalary();
    } else if (currentPayrollSubTab === 'jan2027_inc') {
        activeBtn(btnJ27, '#b45309');
        loadJan2027IncrementPlan();
    } else activeBtn(btnSal, '#1d4ed8');
}

async function loadLiveMtdSalary() {
    const dateInput = document.getElementById('liveMtdDateInput');
    const formulaSel = document.getElementById('liveMtdFormulaSelect');
    const tbody = document.getElementById('liveMtdTableBody');
    const secBody = document.getElementById('liveMtdSectionBody');

    const dateVal = dateInput ? (dateInput.value || '').trim() : '';
    const formulaVal = formulaSel ? (formulaSel.value || 'bla_prorata') : 'bla_prorata';

    if (tbody) {
        tbody.innerHTML = '<tr><td colspan="18" style="padding:24px; color:#0f766e; border:1px solid #cbd5e1; font-weight:600;">⏳ আজ পর্যন্ত লাইভ বেতন ও ওভারটাইম হিসাব করা হচ্ছে...</td></tr>';
    }
    if (secBody) {
        secBody.innerHTML = '<tr><td colspan="9" style="padding:14px; color:#64748b; border:1px solid #cbd5e1;">হিসাব হচ্ছে...</td></tr>';
    }

    try {
        const params = new URLSearchParams();
        if (dateVal) params.set('date', dateVal);
        if (formulaVal) params.set('formula', formulaVal);

        const resp = await fetch(`/api/payroll/live-mtd?${params.toString()}`);
        const data = await resp.json();
        if (!data || !data.success) {
            throw new Error((data && data.error) || 'Failed to load live MTD salary');
        }
        currentLiveMtdData = data;

        const meta = data.meta || {};
        if (dateInput && !dateInput.value && meta.as_of_date) {
            dateInput.value = meta.as_of_date;
        }

        // Populate section filter dropdown (preserving selection)
        const secSel = document.getElementById('liveMtdSectionFilter');
        if (secSel) {
            const prevSec = secSel.value || '';
            const secs = (data.section_summary || []).map(s => s.section);
            secSel.innerHTML = '<option value="">সকল সেকশন (All)</option>' +
                secs.map(s => `<option value="${s}">${s}</option>`).join('');
            if (prevSec && secs.includes(prevSec)) {
                secSel.value = prevSec;
            }
        }

        renderLiveMtdTables();
    } catch (err) {
        console.error('loadLiveMtdSalary error:', err);
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="18" style="padding:20px; color:#dc2626; border:1px solid #fca5a5;">❌ লাইভ বেতন লোড করতে সমস্যা হয়েছে: ${err.message}</td></tr>`;
        }
    }
}

function renderLiveMtdTables() {
    if (!currentLiveMtdData) return;
    const data = currentLiveMtdData;
    const meta = data.meta || {};
    const allRecs = data.records || [];

    const secFilterRaw = (document.getElementById('liveMtdSectionFilter')?.value || '').trim();
    const secFilter = secFilterRaw.toLowerCase();
    const groupMode = (document.getElementById('liveMtdGroupMode')?.value || 'section');
    const searchQ = (document.getElementById('liveMtdSearchInput')?.value || '').trim().toLowerCase();

    // Update section switcher pills (1-click section-wise salary sheet!)
    const pillsWrap = document.getElementById('liveMtdSectionPills');
    if (pillsWrap) {
        const secOrder = ['Head Office', 'Factory staff', 'Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Office / Home Staff'];
        const sortedSecs = [...(data.section_summary || [])].sort((a, b) => {
            const ia = secOrder.indexOf(a.section);
            const ib = secOrder.indexOf(b.section);
            return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });
        const allActive = !secFilter;
        let pillsHtml = `<button type="button" onclick="selectLiveMtdSection('')" style="padding:5px 11px; border-radius:999px; font-size:11.5px; font-weight:700; cursor:pointer; border:1.5px solid #0f766e; background:${allActive ? '#0f766e' : '#ffffff'}; color:${allActive ? '#ffffff' : '#0f766e'};">📋 সকল সেকশন (${toBnNum(allRecs.length)})</button>`;
        sortedSecs.forEach(s => {
            const isAct = (s.section.toLowerCase() === secFilter);
            pillsHtml += `<button type="button" onclick="selectLiveMtdSection('${s.section.replace(/'/g, "\\'")}')" style="padding:5px 11px; border-radius:999px; font-size:11.5px; font-weight:700; cursor:pointer; border:1px solid ${isAct ? '#0f766e' : '#99f6e4'}; background:${isAct ? '#0f766e' : '#ffffff'}; color:${isAct ? '#ffffff' : '#115e59'};">${s.section} (${toBnNum(s.total_workers)}) • ৳${Math.round(s.total_payable).toLocaleString()}</button>`;
        });
        pillsWrap.innerHTML = pillsHtml;
    }

    // Update Excel & Print button labels to reflect active section
    const btnEx = document.getElementById('btnLiveMtdExcel');
    const btnPr = document.getElementById('btnLiveMtdPrint');
    if (btnEx) btnEx.innerText = secFilterRaw ? `📥 এক্সেল (${secFilterRaw})` : '📥 সেকশন-ভিত্তিক এক্সেল (.xlsx)';
    if (btnPr) btnPr.innerText = secFilterRaw ? `🖨️ প্রিন্ট (${secFilterRaw})` : '🖨️ প্রিন্ট (সকল সেকশন)';

    // Hide multi-section summary wrap when viewing a standalone single section sheet (cleaner print!)
    const secSumWrap = document.getElementById('liveMtdSectionSummaryWrap');
    if (secSumWrap) secSumWrap.style.display = secFilterRaw ? 'none' : 'block';

    const filtered = allRecs.filter(r => {
        if (secFilter && (r.section || '').toLowerCase() !== secFilter) return false;
        if (searchQ) {
            const hay = `${r.emp_id} ${r.name} ${r.name_bn || ''} ${r.designation} ${r.section}`.toLowerCase();
            if (!hay.includes(searchQ)) return false;
        }
        return true;
    });

    // Recompute totals for currently filtered rows so KPI cards reflect active filter too!
    let sMonthlyGross = 0, sAccruedGross = 0, sDed = 0, sNet = 0, sOtHrs = 0, sOtAmt = 0, sTotal = 0;
    let activeCnt = 0, inactiveCnt = 0;
    filtered.forEach(r => {
        sMonthlyGross += Number(r.gross || 0);
        sAccruedGross += Number(r.accrued_gross || 0);
        sDed += Number(r.absent_deduction || 0);
        sNet += Number(r.earned_net || 0);
        sOtHrs += Number(r.ot_hours || 0);
        sOtAmt += Number(r.ot_amount || 0);
        sTotal += Number(r.total_payable || 0);
        if (r.is_inactive) inactiveCnt++;
        else activeCnt++;
    });

    const fmtTk = (v) => `৳ ${Math.round(Number(v || 0)).toLocaleString()}`;
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };

    setT('mtdStatPeriod', `${meta.month_str || ''} (১–${toBnNum(meta.as_of_day || 0)} দিন)`);
    setT('mtdStatPeriodSub', `${toBnNum(meta.as_of_day || 0)} / ${toBnNum(meta.days_in_month || 31)} দিন (${meta.progress_pct || 0}%) • তারিখ: ${meta.as_of_date_bn || meta.as_of_date || ''}`);
    setT('mtdStatAccruedGross', fmtTk(sAccruedGross));
    setT('mtdStatFullGrossSub', `পূর্ণ মাসের গ্রস: ${fmtTk(sMonthlyGross)}`);
    setT('mtdStatDeduction', fmtTk(sDed));
    setT('mtdStatWorkersSub', `সক্রিয় কর্মী: ${toBnNum(activeCnt)} / ${toBnNum(filtered.length)} জন${inactiveCnt > 0 ? ` (হাজিরা শূন্য: ${toBnNum(inactiveCnt)})` : ''}`);
    setT('mtdStatNet', fmtTk(sNet));
    setT('mtdStatOT', fmtTk(sOtAmt));
    setT('mtdStatOtHrsSub', `মোট ${Number(sOtHrs.toFixed(1)).toLocaleString()} ঘণ্টা`);
    setT('mtdStatGrandTotal', fmtTk(sTotal));

    const fLbl = meta.formula === 'payable_days_gross' ? 'Payable Days Pro-Rata' : 'BLA 2006 Pro-Rata';
    const secHeaderPrefix = secFilterRaw ? `SECTION: ${secFilterRaw.toUpperCase()} — ` : '';
    setT('liveMtdPrintSubtitle', `${secHeaderPrefix}${(meta.month_str || '').toUpperCase()} — DAY 1 TO ${meta.as_of_day} OF ${meta.days_in_month} (AS OF ${meta.as_of_date}) [${fLbl}]`);

    // 1. Render Section Summary Table
    const secBody = document.getElementById('liveMtdSectionBody');
    if (secBody) {
        const secList = (data.section_summary || []).filter(s => !secFilter || (s.section || '').toLowerCase() === secFilter);
        let htmlS = '';
        let tAct = 0, tTotW = 0, tMg = 0, tAg = 0, tDd = 0, tNt = 0, tOh = 0, tOa = 0, tTp = 0;
        secList.forEach(s => {
            tAct += s.active_workers || 0;
            tTotW += s.total_workers || 0;
            tMg += s.monthly_gross || 0;
            tAg += s.accrued_gross || 0;
            tDd += s.absent_deduction || 0;
            tNt += s.earned_net || 0;
            tOh += s.ot_hours || 0;
            tOa += s.ot_amount || 0;
            tTp += s.total_payable || 0;
            const escSec = s.section.replace(/'/g, "\\'");
            htmlS += `
                <tr style="cursor:pointer;" onclick="selectLiveMtdSection('${escSec}')" title="এই সেকশনের আলাদা স্যালারি শিট খুলতে ক্লিক করুন">
                    <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:left; font-weight:700; color:#0f766e; text-decoration:underline;">${s.section} →</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 6px;">${s.active_workers} / ${s.total_workers} জন</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right;">৳ ${Math.round(s.monthly_gross).toLocaleString()}</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right;">৳ ${Math.round(s.accrued_gross).toLocaleString()}</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; color:#b91c1c;">৳ ${Math.round(s.absent_deduction).toLocaleString()}</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; font-weight:700; color:#065f46;">৳ ${Math.round(s.earned_net).toLocaleString()}</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 6px;">${Number(s.ot_hours || 0).toFixed(1)}h</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; color:#b45309; font-weight:600;">৳ ${Math.round(s.ot_amount).toLocaleString()}</td>
                    <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; font-weight:800; background:#f0fdfa; color:#0f766e;">৳ ${Math.round(s.total_payable).toLocaleString()}</td>
                </tr>
            `;
        });
        htmlS += `
            <tr style="background:#e2e8f0; font-weight:800;">
                <td style="border:1px solid #64748b; padding:7px 8px; text-align:left;">সর্বমোট (Total)</td>
                <td style="border:1px solid #64748b; padding:7px 6px;">${tAct} / ${tTotW} জন</td>
                <td style="border:1px solid #64748b; padding:7px 8px; text-align:right;">৳ ${Math.round(tMg).toLocaleString()}</td>
                <td style="border:1px solid #64748b; padding:7px 8px; text-align:right;">৳ ${Math.round(tAg).toLocaleString()}</td>
                <td style="border:1px solid #64748b; padding:7px 8px; text-align:right; color:#991b1b;">৳ ${Math.round(tDd).toLocaleString()}</td>
                <td style="border:1px solid #64748b; padding:7px 8px; text-align:right; color:#065f46;">৳ ${Math.round(tNt).toLocaleString()}</td>
                <td style="border:1px solid #64748b; padding:7px 6px;">${Number(tOh.toFixed(1))}h</td>
                <td style="border:1px solid #64748b; padding:7px 8px; text-align:right; color:#92400e;">৳ ${Math.round(tOa).toLocaleString()}</td>
                <td style="border:1px solid #64748b; padding:7px 8px; text-align:right; background:#99f6e4; color:#115e59; font-size:12.5px;">৳ ${Math.round(tTp).toLocaleString()}</td>
            </tr>
        `;
        secBody.innerHTML = htmlS;
    }

    // 2. Render Worker-wise Live MTD Table (Grouped Section-by-Section OR Flat)
    const tbody = document.getElementById('liveMtdTableBody');
    const tfoot = document.getElementById('liveMtdTableFoot');
    if (!tbody) return;

    if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="18" style="padding:20px; color:#64748b; border:1px solid #cbd5e1;">ফিল্টার অনুযায়ী কোনো কর্মী পাওয়া যায়নি।</td></tr>';
        if (tfoot) tfoot.style.display = 'none';
        return;
    }

    const activeMonthLbl = meta.month_str || _getCurrentBdMonthLabel();
    const renderWorkerRow = (r, slNum) => {
        const rowBg = r.is_inactive ? 'background:#fff7ed; color:#64748b;' : (slNum % 2 === 0 ? 'background:#f8fafc;' : '');
        const noteBadge = r.status_note ? `<div style="font-size:9.5px; color:#c2410c; font-weight:600;">${r.status_note}</div>` : '';
        return `
            <tr style="${rowBg}">
                <td style="border:1px solid #cbd5e1; padding:5px 4px;">${slNum}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 5px; font-weight:700;">${r.emp_id}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:left; font-weight:600;">${r.name}${noteBadge}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:left;">${r.designation}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 5px;">${r.section}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 5px; text-align:right;">${Math.round(r.gross).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 3px; color:#15803d; font-weight:700;">${r.present_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 3px; color:${r.absent_days > 0 ? '#dc2626' : '#64748b'}; font-weight:${r.absent_days > 0 ? '700' : '400'};">${r.absent_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 3px; color:#0284c7;">${r.leave_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 3px; color:#7c3aed;">${r.holiday_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 3px; font-weight:700;">${r.payable_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 5px; text-align:right;">${Math.round(r.accrued_gross).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 5px; text-align:right; color:${r.absent_deduction > 0 ? '#b91c1c' : '#64748b'};">${Math.round(r.absent_deduction).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:right; font-weight:700; background:#ecfdf5; color:#065f46;">${Math.round(r.earned_net).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 5px;">${r.ot_hours > 0 ? r.ot_hours : '0'}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:right; background:#fffbeb; color:#92400e;">${Math.round(r.ot_amount).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:right; font-weight:800; background:#f0fdfa; color:#0f766e;">${Math.round(r.total_payable).toLocaleString()}</td>
                <td class="no-print" style="border:1px solid #cbd5e1; padding:4px; white-space:nowrap;">
                    <button type="button" onclick="openIndividualMonthlyAttModal('${r.emp_id}', '${activeMonthLbl}')" style="background:#0284c7; color:white; border:none; border-radius:4px; padding:3px 7px; font-size:10.5px; cursor:pointer; font-weight:600;">👁️ দেখুন</button>
                    <button type="button" onclick="openSinglePaySlip('live_mtd', '${r.emp_id}')" style="background:#0f766e; color:white; border:none; border-radius:4px; padding:3px 7px; font-size:10.5px; cursor:pointer; font-weight:600; margin-left:3px;" title="এই কর্মীর পে স্লিপ প্রিন্ট করুন">🧾 পে স্লিপ</button>
                </td>
            </tr>
        `;
    };

    if (groupMode === 'section' && !secFilterRaw) {
        const secOrder = ['Head Office', 'Factory staff', 'Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Office / Home Staff'];
        const grouped = {};
        filtered.forEach(r => {
            const k = (r.section || 'Production').trim();
            if (!grouped[k]) grouped[k] = [];
            grouped[k].push(r);
        });
        const orderedKeys = Object.keys(grouped).sort((a, b) => {
            const ia = secOrder.indexOf(a);
            const ib = secOrder.indexOf(b);
            return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });

        let html = '';
        orderedKeys.forEach(secName => {
            const rows = grouped[secName];
            const escSec = secName.replace(/'/g, "\\'");
            let gMg = 0, gAg = 0, gDed = 0, gNet = 0, gOh = 0, gOa = 0, gTp = 0;
            rows.forEach(r => {
                gMg += Number(r.gross || 0);
                gAg += Number(r.accrued_gross || 0);
                gDed += Number(r.absent_deduction || 0);
                gNet += Number(r.earned_net || 0);
                gOh += Number(r.ot_hours || 0);
                gOa += Number(r.ot_amount || 0);
                gTp += Number(r.total_payable || 0);
            });
            html += `
                <tr style="background:#dbeafe;">
                    <td colspan="18" style="border:1px solid #94a3b8; padding:6px 10px; text-align:left; font-weight:800; color:#1e3a8a; font-size:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                            <span>🏭 SECTION: ${secName.toUpperCase()} (${toBnNum(rows.length)} জন কর্মী)</span>
                            <span class="no-print" style="display:inline-flex; gap:5px;">
                                <button type="button" onclick="selectLiveMtdSection('${escSec}')" style="background:#ffffff; color:#1e40af; border:1px solid #93c5fd; border-radius:5px; padding:2px 8px; font-size:11px; font-weight:700; cursor:pointer;">📄 আলাদা শিট</button>
                                <button type="button" onclick="printLiveMtdSection('${escSec}')" style="background:#1e40af; color:#ffffff; border:none; border-radius:5px; padding:2px 8px; font-size:11px; font-weight:700; cursor:pointer;">🖨️ প্রিন্ট</button>
                                <button type="button" onclick="exportLiveMtdToExcel('${escSec}')" style="background:#15803d; color:#ffffff; border:none; border-radius:5px; padding:2px 8px; font-size:11px; font-weight:700; cursor:pointer;">📥 এক্সেল</button>
                            </span>
                        </div>
                    </td>
                </tr>
            `;
            rows.forEach((r, i) => { html += renderWorkerRow(r, i + 1); });
            html += `
                <tr style="background:#f1f5f9; font-weight:800;">
                    <td colspan="5" style="border:1px solid #94a3b8; padding:6px 8px; text-align:right; color:#0f172a;">সাব-টোটাল (${secName} — ${rows.length} জন):</td>
                    <td style="border:1px solid #94a3b8; padding:6px 5px; text-align:right;">${Math.round(gMg).toLocaleString()}</td>
                    <td colspan="5" style="border:1px solid #94a3b8; padding:6px 4px;">—</td>
                    <td style="border:1px solid #94a3b8; padding:6px 5px; text-align:right;">${Math.round(gAg).toLocaleString()}</td>
                    <td style="border:1px solid #94a3b8; padding:6px 5px; text-align:right; color:#991b1b;">${Math.round(gDed).toLocaleString()}</td>
                    <td style="border:1px solid #94a3b8; padding:6px 6px; text-align:right; background:#d1fae5; color:#065f46;">${Math.round(gNet).toLocaleString()}</td>
                    <td style="border:1px solid #94a3b8; padding:6px 5px;">${Number(gOh.toFixed(1))}h</td>
                    <td style="border:1px solid #94a3b8; padding:6px 6px; text-align:right; background:#fef3c7; color:#92400e;">${Math.round(gOa).toLocaleString()}</td>
                    <td style="border:1px solid #94a3b8; padding:6px 6px; text-align:right; background:#ccfbf1; color:#115e59;">৳ ${Math.round(gTp).toLocaleString()}</td>
                    <td class="no-print" style="border:1px solid #94a3b8;"></td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    } else {
        tbody.innerHTML = filtered.map((r, idx) => renderWorkerRow(r, idx + 1)).join('');
    }

    if (tfoot) {
        tfoot.style.display = 'table-footer-group';
        setT('mtdFootMonthlyGross', Math.round(sMonthlyGross).toLocaleString());
        setT('mtdFootDaysInfo', `${filtered.length} জন (${meta.as_of_day || 0}/${meta.days_in_month || 31} দিন)`);
        setT('mtdFootAccruedGross', Math.round(sAccruedGross).toLocaleString());
        setT('mtdFootDeduction', Math.round(sDed).toLocaleString());
        setT('mtdFootNet', Math.round(sNet).toLocaleString());
        setT('mtdFootOtHrs', `${Number(sOtHrs.toFixed(1))}h`);
        setT('mtdFootOtAmt', Math.round(sOtAmt).toLocaleString());
        setT('mtdFootGrandTotal', `৳ ${Math.round(sTotal).toLocaleString()}`);
    }
}

function selectLiveMtdSection(secName) {
    const sel = document.getElementById('liveMtdSectionFilter');
    if (sel) sel.value = secName || '';
    renderLiveMtdTables();
}

function printLiveMtdSection(secName) {
    selectLiveMtdSection(secName);
    setTimeout(() => {
        if (typeof printSalarySheetOnly === 'function') printSalarySheetOnly();
    }, 120);
}

function exportLiveMtdToExcel(overrideSection) {
    const dateVal = document.getElementById('liveMtdDateInput')?.value || '';
    const formulaVal = document.getElementById('liveMtdFormulaSelect')?.value || 'bla_prorata';
    const secVal = (typeof overrideSection === 'string') ? overrideSection : (document.getElementById('liveMtdSectionFilter')?.value || '');
    const params = new URLSearchParams();
    if (dateVal) params.set('date', dateVal);
    if (formulaVal) params.set('formula', formulaVal);
    if (secVal) params.set('section', secVal);
    window.location.href = `/api/payroll/live-mtd/export-excel?${params.toString()}`;
}

function syncSalaryMonthTitle(val) {
    const upper = (val || '').trim().toUpperCase();
    ['salarySheetMonthTitle', 'otSheetMonthTitle', 'summarySheetMonthTitle', 'summaryOtMonthTitle'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = upper;
    });
}

function onAttendanceFileSelected(input) {
    if (!input || !input.files || !input.files.length) return;
    const fname = input.files[0].name || '';
    const monthNames = [
        { full: 'January', keys: ['january', 'jan'] },
        { full: 'February', keys: ['february', 'feb'] },
        { full: 'March', keys: ['march', 'mar'] },
        { full: 'April', keys: ['april', 'apr'] },
        { full: 'May', keys: ['may'] },
        { full: 'June', keys: ['june', 'jun'] },
        { full: 'July', keys: ['july', 'jul'] },
        { full: 'August', keys: ['august', 'aug'] },
        { full: 'September', keys: ['september', 'sept', 'sep'] },
        { full: 'October', keys: ['october', 'oct'] },
        { full: 'November', keys: ['november', 'nov'] },
        { full: 'December', keys: ['december', 'dec'] }
    ];

    const lower = fname.toLowerCase();
    let detectedMonth = null;
    for (const m of monthNames) {
        for (const k of m.keys) {
            const regex = new RegExp(`(^|[^a-z])${k}([^a-z]|$)`, 'i');
            if (regex.test(lower)) {
                detectedMonth = m.full;
                break;
            }
        }
        if (detectedMonth) break;
    }

    let detectedYear = null;
    const y4 = fname.match(/(20\d{2})/);
    if (y4) {
        detectedYear = y4[1];
    } else {
        const y2 = fname.match(/(?:^|[^0-9])(\d{2})(?:[^0-9]|$)/g);
        if (y2 && y2.length > 0) {
            const lastNum = y2[y2.length - 1].replace(/\D/g, '');
            if (parseInt(lastNum, 10) >= 20 && parseInt(lastNum, 10) <= 35) {
                detectedYear = '20' + lastNum;
            }
        }
    }

    if (detectedMonth) {
        const yr = detectedYear || String(new Date().getFullYear());
        const formatted = `${detectedMonth} ${yr}`;
        const monthInput = document.getElementById('payrollMonthInput');
        if (monthInput) monthInput.value = formatted;
        syncSalaryMonthTitle(formatted);
        syncCalendarPickerFromMonthStr(formatted);

        const daysInput = document.getElementById('payrollDaysInput');
        if (daysInput) {
            const m31 = ['January', 'March', 'May', 'July', 'August', 'October', 'December'];
            daysInput.value = m31.includes(detectedMonth) ? 31 : (detectedMonth === 'February' ? 28 : 30);
        }
    }
}

async function uploadAttendanceFile() {
    const fileInput = document.getElementById('attendanceFileInput');
    const monthInput = document.getElementById('payrollMonthInput');
    const daysInput = document.getElementById('payrollDaysInput');
    const statusMsg = document.getElementById('uploadStatusMsg');

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        alert('অনুগ্রহ করে প্রথমে আপনার ZKTeco অ্যাটেন্ডেন্স ফাইল (CSV/Excel) নির্বাচন করুন!');
        return;
    }

    const file = fileInput.files[0];
    const monthStr = (monthInput && monthInput.value.trim()) ? monthInput.value.trim() : 'October 2026';
    const daysCount = daysInput ? daysInput.value.trim() : '31';

    const formData = new FormData();
    formData.append('file', file);
    formData.append('month', monthStr);
    formData.append('days_in_month', daysCount);

    if (statusMsg) {
        statusMsg.innerHTML = '⏳ ফাইল আপলোড ও স্যালারি হিসাব করা হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...';
        statusMsg.style.color = '#2563eb';
    }

    try {
        const res = await fetch('/api/attendance/upload', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();

        if (data.success) {
            currentPayrollRecords = data.records;
            const sel = document.getElementById('payrollMonthSelect');
            if (sel) {
                if (!Array.from(sel.options).some(o => o.value === monthStr)) {
                    const opt = document.createElement('option');
                    opt.value = monthStr;
                    opt.textContent = monthStr;
                    sel.insertBefore(opt, sel.firstChild);
                }
                sel.value = monthStr;
            }
            renderPayrollTable(currentPayrollRecords, monthStr);
            if (statusMsg) {
                statusMsg.innerHTML = `✅ ${data.message}`;
                statusMsg.style.color = '#16a34a';
            }
        } else {
            alert('ভুল হয়েছে: ' + (data.error || 'অজানা ত্রুটি'));
            if (statusMsg) {
                statusMsg.innerHTML = `❌ ${data.error || 'প্রসেস করা যায়নি'}`;
                statusMsg.style.color = '#dc2626';
            }
        }
    } catch (err) {
        console.error('Attendance upload error:', err);
        alert('সার্ভারের সাথে যোগাযোগে সমস্যা হয়েছে!');
        if (statusMsg) {
            statusMsg.innerHTML = '❌ ফাইল প্রসেস করতে ব্যর্থ হয়েছে।';
            statusMsg.style.color = '#dc2626';
        }
    }
}

const FULL_MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

function syncCalendarPickerFromMonthStr(monthStr) {
    const picker = document.getElementById('payrollMonthPicker');
    if (!picker || !monthStr) return;
    const lower = monthStr.toLowerCase();
    const yrMatch = monthStr.match(/(20\d{2})/);
    if (!yrMatch) return;
    const yr = yrMatch[1];
    for (let i = 0; i < FULL_MONTH_NAMES.length; i++) {
        if (lower.includes(FULL_MONTH_NAMES[i].toLowerCase())) {
            const mm = String(i + 1).padStart(2, '0');
            picker.value = `${yr}-${mm}`;
            return;
        }
    }
}

function onMonthCalendarChanged(ymVal) {
    if (!ymVal || !ymVal.includes('-')) return;
    const parts = ymVal.split('-');
    const yr = parseInt(parts[0], 10);
    const mo = parseInt(parts[1], 10);
    if (isNaN(yr) || isNaN(mo) || mo < 1 || mo > 12) return;

    const monthStr = `${FULL_MONTH_NAMES[mo - 1]} ${yr}`;
    const monthInput = document.getElementById('payrollMonthInput');
    if (monthInput) monthInput.value = monthStr;
    syncSalaryMonthTitle(monthStr);

    const daysInMonth = new Date(yr, mo, 0).getDate();
    const daysInput = document.getElementById('payrollDaysInput');
    if (daysInput) daysInput.value = daysInMonth;

    const sel = document.getElementById('payrollMonthSelect');
    if (sel && Array.from(sel.options).some(o => o.value === monthStr)) {
        sel.value = monthStr;
    }

    fetchPayrollData(monthStr);
}

function onMonthSelectChanged() {
    const sel = document.getElementById('payrollMonthSelect');
    if (!sel) return;
    const month = sel.value;
    const monthInput = document.getElementById('payrollMonthInput');
    if (monthInput) monthInput.value = month;
    syncSalaryMonthTitle(month);
    syncCalendarPickerFromMonthStr(month);
    const daysInput = document.getElementById('payrollDaysInput');
    if (daysInput) {
        daysInput.value = (month.toLowerCase().includes('july') || month.toLowerCase().includes('august') || month.toLowerCase().includes('october') || month.toLowerCase().includes('december') || month.toLowerCase().includes('january') || month.toLowerCase().includes('march') || month.toLowerCase().includes('may')) ? 31 : 30;
    }
    fetchPayrollData(month);
}

function loadCurrentMonthSalaries() {
    const monthInput = document.getElementById('payrollMonthInput');
    const sel = document.getElementById('payrollMonthSelect');
    const month = (monthInput && monthInput.value.trim()) ? monthInput.value.trim() : (sel ? sel.value : 'October 2026');
    fetchPayrollData(month);
}

async function fetchPayrollData(monthStr) {
    const sel = document.getElementById('payrollMonthSelect');
    const monthInput = document.getElementById('payrollMonthInput');
    monthStr = monthStr || (sel ? sel.value : 'October 2026');
    if (monthInput && monthStr) monthInput.value = monthStr;
    syncSalaryMonthTitle(monthStr);
    syncCalendarPickerFromMonthStr(monthStr);

    try {
        const res = await fetch(`/api/payroll?month=${encodeURIComponent(monthStr)}`);
        const data = await res.json();

        if (data.available_months && sel) {
            let optionsHtml = '';
            data.available_months.forEach(m => {
                optionsHtml += `<option value="${m}" ${m === monthStr ? 'selected' : ''}>${m}</option>`;
            });
            sel.innerHTML = optionsHtml;
            if (Array.from(sel.options).some(o => o.value === monthStr)) {
                sel.value = monthStr;
            }
        }

        if (data.success && data.records && data.records.length > 0) {
            currentPayrollRecords = data.records;
            renderPayrollTable(currentPayrollRecords, monthStr);
        } else {
            currentPayrollRecords = [];
            renderPayrollTable([], monthStr);
        }
    } catch (e) {
        console.error('Fetch payroll error:', e);
    }
}

function populateSectionFilter(records) {
    const sel = document.getElementById('payrollFilterSection');
    if (!sel) return;
    const currentVal = sel.value ? sel.value.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim() : '';
    const sections = new Set();
    (records || []).forEach(r => {
        if (r.section) {
            const cleanSec = r.section.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
            if (cleanSec) sections.add(cleanSec);
        }
    });
    let html = '<option value="">সকল সেকশন (All)</option>';
    Array.from(sections).sort().forEach(sec => {
        html += `<option value="${sec}">${sec}</option>`;
    });
    sel.innerHTML = html;
    if (currentVal) sel.value = currentVal;
}

function filterPayrollTable() {
    const searchVal = (document.getElementById('payrollFilterSearch') ? document.getElementById('payrollFilterSearch').value : '').toLowerCase().trim();
    const rawSec = document.getElementById('payrollFilterSection') ? document.getElementById('payrollFilterSection').value : '';
    const sectionVal = rawSec.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

    if (!currentPayrollRecords) return;

    const filtered = currentPayrollRecords.filter(r => {
        const cardMatch = r.emp_id && String(r.emp_id).toLowerCase().includes(searchVal);
        const nameMatch = r.name && String(r.name).toLowerCase().includes(searchVal);
        const desigMatch = r.designation && String(r.designation).toLowerCase().includes(searchVal);
        const secTextMatch = r.section && String(r.section).toLowerCase().includes(searchVal);

        const matchSearch = !searchVal || cardMatch || nameMatch || desigMatch || secTextMatch;
        const rSec = (r.section || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
        const matchSection = !sectionVal || rSec === sectionVal;
        return matchSearch && matchSection;
    });

    const monthStr = document.getElementById('payrollMonthSelect') ? document.getElementById('payrollMonthSelect').value : 'September 2026';
    renderPayrollTable(filtered, monthStr, false);
}

function resetPayrollFilter() {
    const sInput = document.getElementById('payrollFilterSearch');
    const secSelect = document.getElementById('payrollFilterSection');
    if (sInput) sInput.value = '';
    if (secSelect) secSelect.value = '';
    const monthStr = document.getElementById('payrollMonthSelect') ? document.getElementById('payrollMonthSelect').value : 'September 2026';
    renderPayrollTable(currentPayrollRecords, monthStr, false);
}

function isOtAllowedSection(sec) {
    const s = String(sec || '').toLowerCase().trim();
    return ['cartoon', 'catoon', 'poly', 'crochet', 'jacquard'].includes(s);
}

function renderPayrollTable(records, monthStr, updateSections = true) {
    displayedPayrollRecords = records || [];
    const tbody = document.getElementById('salaryTableBody');
    const tfoot = document.getElementById('salaryTableFoot');
    const otBody = document.getElementById('otTableBody');
    const otFoot = document.getElementById('otTableFoot');
    const monthTitle = document.getElementById('salarySheetMonthTitle');
    const otMonthTitle = document.getElementById('otSheetMonthTitle');

    const editedMonth = document.getElementById('payrollMonthInput')?.value?.trim();
    const displayMonth = editedMonth || monthStr;
    if (displayMonth) {
        if (monthTitle) monthTitle.innerText = displayMonth.toUpperCase();
        if (otMonthTitle) otMonthTitle.innerText = displayMonth.toUpperCase();
    }

    if (updateSections) {
        populateSectionFilter(currentPayrollRecords);
    }

    if (!tbody) return;

    if (!records || records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="21" style="padding:25px; color:#64748b; font-size:13px; text-align:center;">কোনো স্যালারি শিট ডাটা পাওয়া যায়নি বা ফিল্টারের সাথে মিলেনি।</td></tr>`;
        if (tfoot) tfoot.style.display = 'none';
        if (otBody) otBody.innerHTML = `<tr><td colspan="18" style="padding:25px; color:#64748b; font-size:13px; text-align:center;">কোনো ওভারটাইম শিট ডাটা পাওয়া যায়নি।</td></tr>`;
        if (otFoot) otFoot.style.display = 'none';
        updatePayrollCounters([], 0, 0, 0, 0, 0, 0);
        return;
    }

    let totGross = 0;
    let totBasic = 0;
    let totHouse = 0;
    let totDed = 0;
    let totOtHours = 0;
    let totOtTk = 0;
    let totNet = 0;
    let totPayable = 0;

    let rowsHtml = '';
    records.forEach((r, idx) => {
        const gross = Number(r.gross) || 0;
        const basic = Number(r.basic) || 0;
        const house = Number(r.house_rent) || 0;
        const ded = Number(r.absent_deduction) || 0;
        const otH = Number(r.ot_hours) || 0;
        const otTk = Number(r.ot_amount) || 0;
        const net = Number(r.net_salary) || 0;
        const payable = Number(r.total_payable) || (net + otTk);

        totGross += gross;
        totBasic += basic;
        totHouse += house;
        totDed += ded;
        totOtHours += otH;
        totOtTk += otTk;
        totNet += net;
        totPayable += payable;

        const rowId = r.id || r.emp_id;

        rowsHtml += `
            <tr style="border-bottom:1px solid #cbd5e1; ${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
                <td style="border:1px solid #cbd5e1; padding:4px 2px;">${idx + 1}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 3px; font-weight:600;">${r.emp_id}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 6px; text-align:left; font-weight:500;">${r.name}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px;">${r.designation}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px; font-size:10px;">${r.section}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px;">${r.grade}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px;">${Math.round(basic).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px;">${Math.round(house).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px;">${r.medical}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px;">${r.fa}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px;">${r.ta}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px; font-weight:600;">${Math.round(gross).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px; color:#047857; font-weight:600;">${r.present_days}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px; ${r.absent_days > 0 ? 'color:#b91c1c; font-weight:bold;' : ''}">${r.absent_days}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px; ${r.leave_days > 0 ? 'color:#0284c7; font-weight:bold; background:#f0f9ff;' : ''}">${r.leave_days || 0}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px;">${r.holiday_days}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 2px; font-weight:600;">${r.payable_days}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px; ${ded > 0 ? 'color:#b91c1c; font-weight:bold;' : ''}">৳ ${Math.round(ded).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 6px; font-weight:bold; font-size:12px; color:#14532d; background:#f0fdf4;">৳ ${Math.round(net).toLocaleString()}</td>
                <td class="no-print" style="border:1px solid #cbd5e1; padding:3px 4px; white-space:nowrap;">
                    <button type="button" class="btn btn-sm btn-outline" style="padding:2px 6px; font-size:11px; font-weight:600; cursor:pointer;" onclick="openEditPayrollModal('${rowId}')" title="বেতন ও দিন এডিট করুন">✏️ এডিট</button>
                    <button type="button" class="btn btn-sm" style="background:#16a34a; color:white; border:none; padding:2px 7px; font-size:11px; margin-left:3px; cursor:pointer; border-radius:3px; font-weight:600;" onclick="syncIndividualPayrollFromAtt('${r.emp_id}', '${monthStr}')" title="বায়োমেট্রিক হাজিরা থেকে এই কর্মীর সেলারি ইনপুট করুন">🔄 সিঙ্ক</button>
                    <button type="button" class="btn btn-sm" style="background:#0284c7; color:white; border:none; padding:2px 7px; font-size:11px; margin-left:3px; cursor:pointer; border-radius:3px; font-weight:600;" onclick="openIndividualMonthlyAttModal('${r.emp_id}', '${monthStr}')" title="এই কর্মীর পুরো মাসের হাজিরা বিস্তারিত দেখুন">👁️ হাজিরা</button>
                    <button type="button" class="btn btn-sm" style="background:#0f766e; color:white; border:none; padding:2px 7px; font-size:11px; margin-left:3px; cursor:pointer; border-radius:3px; font-weight:600;" onclick="openSinglePaySlip('saved', '${r.emp_id}')" title="এই কর্মীর অফিসিয়াল পে স্লিপ (ফরম-৩৮) প্রিন্ট করুন">🧾 পে স্লিপ</button>
                </td>
                <td style="border:1px solid #cbd5e1; padding:4px 8px;"></td>
            </tr>
        `;
    });

    tbody.innerHTML = rowsHtml;

    if (tfoot) {
        tfoot.style.display = 'table-footer-group';
        tfoot.innerHTML = `
            <tr style="background:#e2e8f0; font-weight:bold; border-top:2px solid #64748b;">
                <td colspan="6" style="border:1px solid #94a3b8; padding:6px; text-align:right;">সর্বমোট (Total):</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px;">৳ ${Math.round(totBasic).toLocaleString()}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px;">৳ ${Math.round(totHouse).toLocaleString()}</td>
                <td colspan="3" style="border:1px solid #94a3b8; padding:6px 2px;">-</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#0f172a;">৳ ${Math.round(totGross).toLocaleString()}</td>
                <td colspan="5" style="border:1px solid #94a3b8; padding:6px 2px;">-</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#991b1b;">৳ ${Math.round(totDed).toLocaleString()}</td>
                <td style="border:1px solid #94a3b8; padding:6px 6px; color:#14532d; font-size:13px; background:#dcfce7;">৳ ${Math.round(totNet).toLocaleString()}</td>
                <td class="no-print" style="border:1px solid #94a3b8; padding:6px 2px;">-</td>
                <td style="border:1px solid #94a3b8; padding:6px;">-</td>
            </tr>
        `;
    }

    // Render Separate OT Sheet (Only Cartoon, Poly, Crochet, Jacquard)
    if (otBody) {
        const otRecords = records.filter(r => isOtAllowedSection(r.section));
        if (otRecords.length === 0) {
            otBody.innerHTML = `<tr><td colspan="18" style="padding:25px; color:#64748b; font-size:13px; text-align:center;">ওভারটাইম প্রযোজ্য সেকশন (Cartoon, Poly, Crochet, Jacquard)-এর কোনো কর্মী পাওয়া যায়নি।</td></tr>`;
            if (otFoot) otFoot.style.display = 'none';
        } else {
            let otTotBasic = 0, otTotHouse = 0, otTotGross = 0, otTotHrs = 0, otTotTkSum = 0;
            let otHtml = '';
            otRecords.forEach((r, idx) => {
                const basic = Number(r.basic) || 0;
                const house = Number(r.house_rent) || 0;
                const gross = Number(r.gross) || 0;
                const otH = Number(r.ot_hours) || 0;
                const otTk = Number(r.ot_amount) || 0;
                const rowId = r.id || r.emp_id;

                otTotBasic += basic;
                otTotHouse += house;
                otTotGross += gross;
                otTotHrs += otH;
                otTotTkSum += otTk;

                otHtml += `
                    <tr style="border-bottom:1px solid #cbd5e1; ${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
                        <td style="border:1px solid #cbd5e1; padding:4px 3px;">${idx + 1}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px; font-weight:600;">${r.emp_id}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 6px; text-align:left; font-weight:500;">${r.name}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px;">${r.joining_date || ''}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px;">${r.section}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px;">${r.designation}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 3px;">${r.grade}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px;">${Math.round(basic).toLocaleString()}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px;">${Math.round(house).toLocaleString()}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 3px;">${r.medical}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 3px;">${r.ta}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 3px;">${r.fa}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px; font-weight:600;">${Math.round(gross).toLocaleString()}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px; font-weight:600; color:#1d4ed8;">${otH}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 4px;">${r.ot_rate}</td>
                        <td style="border:1px solid #cbd5e1; padding:4px 6px; font-weight:bold; color:#92400e; background:#fefce8;">৳ ${Math.round(otTk).toLocaleString()}</td>
                        <td class="no-print" style="border:1px solid #cbd5e1; padding:3px 4px; white-space:nowrap;">
                            <button type="button" class="btn btn-sm btn-outline" style="padding:2px 6px; font-size:11px; font-weight:600; cursor:pointer;" onclick="openEditPayrollModal('${rowId}')" title="ওভারটাইম এডিট করুন">✏️ এডিট</button>
                            <button type="button" class="btn btn-sm" style="background:#0284c7; color:white; border:none; padding:2px 7px; font-size:11px; margin-left:3px; cursor:pointer; border-radius:3px; font-weight:600;" onclick="openIndividualMonthlyAttModal('${r.emp_id}', '${monthStr}')" title="হাজিরা দেখুন">👁️ হাজিরা</button>
                        </td>
                        <td style="border:1px solid #cbd5e1; padding:4px 10px;"></td>
                    </tr>
                `;
            });
            otBody.innerHTML = otHtml;

            if (otFoot) {
                otFoot.style.display = 'table-footer-group';
                otFoot.innerHTML = `
                    <tr style="background:#e2e8f0; font-weight:bold; border-top:2px solid #64748b;">
                        <td colspan="7" style="border:1px solid #94a3b8; padding:6px; text-align:right;">সর্বমোট (OT Total - ${otRecords.length} জন):</td>
                        <td style="border:1px solid #94a3b8; padding:6px 4px;">৳ ${Math.round(otTotBasic).toLocaleString()}</td>
                        <td style="border:1px solid #94a3b8; padding:6px 4px;">৳ ${Math.round(otTotHouse).toLocaleString()}</td>
                        <td colspan="3" style="border:1px solid #94a3b8; padding:6px 2px;">-</td>
                        <td style="border:1px solid #94a3b8; padding:6px 4px;">৳ ${Math.round(otTotGross).toLocaleString()}</td>
                        <td style="border:1px solid #94a3b8; padding:6px 4px; color:#1e40af;">${otTotHrs.toFixed(1)}</td>
                        <td style="border:1px solid #94a3b8; padding:6px 2px;">-</td>
                        <td style="border:1px solid #94a3b8; padding:6px 6px; color:#92400e; font-size:13px; background:#fef3c7;">৳ ${Math.round(otTotTkSum).toLocaleString()}</td>
                        <td class="no-print" style="border:1px solid #94a3b8; padding:6px 2px;">-</td>
                        <td style="border:1px solid #94a3b8; padding:6px;">-</td>
                    </tr>
                `;
            }
        }
    }

    renderPayrollSummarySheet(records, displayMonth);
    updatePayrollCounters(records, totGross, totOtHours, totOtTk, totDed, totNet, totPayable);
}

function renderPayrollSummarySheet(records, monthStr) {
    const salBody = document.getElementById('summarySalaryBody');
    const salFoot = document.getElementById('summarySalaryFoot');
    const otBody = document.getElementById('summaryOtBody');
    const otFoot = document.getElementById('summaryOtFoot');
    if (!salBody || !otBody) return;

    const sumMonthEl = document.getElementById('summarySheetMonthTitle');
    const sumOtMonthEl = document.getElementById('summaryOtMonthTitle');
    if (monthStr) {
        if (sumMonthEl) sumMonthEl.innerText = monthStr.toUpperCase();
        if (sumOtMonthEl) sumOtMonthEl.innerText = monthStr.toUpperCase();
    }

    if (!records || records.length === 0) {
        salBody.innerHTML = `<tr><td colspan="12" style="padding:18px; text-align:center; color:#64748b; border:1px solid #000;">কোনো ডাটা পাওয়া যায়নি।</td></tr>`;
        otBody.innerHTML = `<tr><td colspan="12" style="padding:18px; text-align:center; color:#64748b; border:1px solid #000;">কোনো ডাটা পাওয়া যায়নি।</td></tr>`;
        if (salFoot) salFoot.innerHTML = '';
        if (otFoot) otFoot.innerHTML = '';
        return;
    }

    // Group by section cleanly
    const order = ['Head Office', 'Factory staff', 'Poly', 'Cartoon', 'Crochet', 'Jacquard'];
    const secGroups = {};
    records.forEach(r => {
        const sec = (r.section || 'Other').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (!secGroups[sec]) {
            secGroups[sec] = {
                section: sec, pop: 0, basic: 0, house: 0, ma: 0, fa: 0, ta: 0,
                gross: 0, ded: 0, net: 0, otHrs: 0, otTk: 0
            };
        }
        const g = secGroups[sec];
        g.pop += 1;
        g.basic += Number(r.basic) || 0;
        g.house += Number(r.house_rent) || 0;
        g.ma += Number(r.medical) || 0;
        g.fa += Number(r.fa) || 0;
        g.ta += Number(r.ta) || 0;
        g.gross += Number(r.gross) || 0;
        g.ded += Number(r.absent_deduction) || 0;
        g.net += Number(r.net_salary) || 0;
        g.otHrs += Number(r.ot_hours) || 0;
        g.otTk += Number(r.ot_amount) || 0;
    });

    const sortedKeys = Object.keys(secGroups).sort((a, b) => {
        const ia = order.findIndex(x => x.toLowerCase() === a.toLowerCase());
        const ib = order.findIndex(x => x.toLowerCase() === b.toLowerCase());
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b);
    });

    let tPop = 0, tBasic = 0, tHouse = 0, tMa = 0, tFa = 0, tTa = 0, tGross = 0, tDed = 0, tNet = 0;
    let salRowsHtml = '';
    sortedKeys.forEach(k => {
        const g = secGroups[k];
        tPop += g.pop;
        tBasic += Math.round(g.basic);
        tHouse += Math.round(g.house);
        tMa += Math.round(g.ma);
        tFa += Math.round(g.fa);
        tTa += Math.round(g.ta);
        tGross += Math.round(g.gross);
        tDed += Math.round(g.ded);
        tNet += Math.round(g.net);

        salRowsHtml += `
            <tr>
                <td style="border:1px solid #000; padding:5px 8px; text-align:left; font-weight:600;">${g.section.toUpperCase()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${g.pop}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.basic).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.house).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.ma).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.fa).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.ta).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px; font-weight:600;">${Math.round(g.gross).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.ded) > 0 ? Math.round(g.ded).toLocaleString() : '-'}</td>
                <td style="border:1px solid #000; padding:5px 6px;">-</td>
                <td style="border:1px solid #000; padding:5px 6px; font-weight:600;">${Math.round(g.net).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 8px;"></td>
            </tr>
        `;
    });
    salBody.innerHTML = salRowsHtml;
    if (salFoot) {
        salFoot.innerHTML = `
            <tr style="background:#f1f5f9; font-weight:bold;">
                <td style="border:1.5px solid #000; padding:6px 8px; text-align:left;">TOTAL</td>
                <td style="border:1.5px solid #000; padding:6px;">${tPop}</td>
                <td style="border:1.5px solid #000; padding:6px;">${tBasic.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${tHouse.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${tMa.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${tFa.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${tTa.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${tGross.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${tDed > 0 ? tDed.toLocaleString() : '-'}</td>
                <td style="border:1.5px solid #000; padding:6px;">-</td>
                <td style="border:1.5px solid #000; padding:6px; font-size:13px;">${tNet.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;"></td>
            </tr>
        `;
    }

    // Table 2: OT Summary (Only Cartoon, Poly, Crochet, Jacquard)
    const otKeys = sortedKeys.filter(k => isOtAllowedSection(k));
    let otPop = 0, otBasic = 0, otHouse = 0, otMa = 0, otFa = 0, otTa = 0, otHrs = 0, otTk = 0;
    let otRowsHtml = '';
    otKeys.forEach(k => {
        const g = secGroups[k];
        otPop += g.pop;
        otBasic += Math.round(g.basic);
        otHouse += Math.round(g.house);
        otMa += Math.round(g.ma);
        otFa += Math.round(g.fa);
        otTa += Math.round(g.ta);
        otHrs += g.otHrs;
        otTk += Math.round(g.otTk);

        otRowsHtml += `
            <tr>
                <td style="border:1px solid #000; padding:5px 8px; text-align:left; font-weight:600;">${g.section.toUpperCase()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${g.pop}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.basic).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.house).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.ma).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.fa).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px;">${Math.round(g.ta).toLocaleString()}</td>
                <td style="border:1px solid #000; padding:5px 6px; font-weight:600;">${g.otHrs > 0 ? g.otHrs.toLocaleString() : '-'}</td>
                <td style="border:1px solid #000; padding:5px 6px;"></td>
                <td style="border:1px solid #000; padding:5px 6px;"></td>
                <td style="border:1px solid #000; padding:5px 6px; font-weight:600;">${Math.round(g.otTk) > 0 ? Math.round(g.otTk).toLocaleString() : '-'}</td>
                <td style="border:1px solid #000; padding:5px 8px;"></td>
            </tr>
        `;
    });
    otBody.innerHTML = otRowsHtml;

    const grandTotal = tNet + otTk;
    if (otFoot) {
        otFoot.innerHTML = `
            <tr style="background:#f1f5f9; font-weight:bold;">
                <td style="border:1.5px solid #000; padding:6px 8px; text-align:left;">TOTAL</td>
                <td style="border:1.5px solid #000; padding:6px;">${otPop}</td>
                <td style="border:1.5px solid #000; padding:6px;">${otBasic.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${otHouse.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${otMa.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${otFa.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${otTa.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">${otHrs.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;">-</td>
                <td style="border:1.5px solid #000; padding:6px;"></td>
                <td style="border:1.5px solid #000; padding:6px; font-size:13px;">${otTk.toLocaleString()}</td>
                <td style="border:1.5px solid #000; padding:6px;"></td>
            </tr>
            <tr style="background:#dcfce7; font-weight:bold; font-size:13.5px;">
                <td colspan="7" style="border:none; padding:10px 6px;"></td>
                <td style="border:1.5px solid #000; padding:8px 6px; text-align:center; background:#f8fafc;">Total</td>
                <td colspan="2" style="border:none; padding:10px 6px;"></td>
                <td style="border:1.5px solid #000; padding:8px 6px; color:#14532d;">${grandTotal.toLocaleString()}</td>
                <td style="border:none; padding:10px 6px;"></td>
            </tr>
        `;
    }
}

// EDIT PAYROLL MODAL FUNCTIONS
let editingPayrollRecord = null;

function openEditPayrollModal(identifier) {
    if (!currentPayrollRecords || currentPayrollRecords.length === 0) return;

    editingPayrollRecord = currentPayrollRecords.find(r => 
        (r.id && String(r.id) === String(identifier)) || 
        (r.emp_id && String(r.emp_id) === String(identifier))
    );

    if (!editingPayrollRecord) {
        alert('শ্রমিকের তথ্য পাওয়া যায়নি!');
        return;
    }

    document.getElementById('edit_payroll_id').value = editingPayrollRecord.id;
    document.getElementById('edit_payroll_card').value = editingPayrollRecord.emp_id;
    document.getElementById('edit_payroll_name').value = editingPayrollRecord.name || '';
    document.getElementById('edit_payroll_designation').value = editingPayrollRecord.designation || '';
    document.getElementById('edit_payroll_section').value = editingPayrollRecord.section || '';
    document.getElementById('edit_payroll_grade').value = editingPayrollRecord.grade || '4';
    document.getElementById('edit_payroll_gross').value = editingPayrollRecord.gross || 12500;
    document.getElementById('edit_payroll_present').value = editingPayrollRecord.present_days || 0;
    document.getElementById('edit_payroll_absent').value = editingPayrollRecord.absent_days || 0;
    document.getElementById('edit_payroll_holiday').value = editingPayrollRecord.holiday_days || 4;
    document.getElementById('edit_payroll_leave').value = editingPayrollRecord.leave_days || 0;
    document.getElementById('edit_payroll_ot_hours').value = editingPayrollRecord.ot_hours || 0;

    const daysInput = document.getElementById('payrollDaysInput');
    const defaultDays = daysInput ? Number(daysInput.value) || 30 : 30;
    const modalDaysEl = document.getElementById('edit_payroll_days_in_month');
    if (modalDaysEl) modalDaysEl.value = defaultDays;

    recalcEditPayrollModal();
    const modal = document.getElementById('editPayrollModal');
    if (modal) modal.style.display = 'flex';
}

function closeEditPayrollModal(e) {
    if (!e || e.target.id === 'editPayrollModal' || e.target.classList.contains('btn-close') || e.target.classList.contains('btn-secondary')) {
        const modal = document.getElementById('editPayrollModal');
        if (modal) modal.style.display = 'none';
        editingPayrollRecord = null;
    }
}

function recalcEditPayrollModal() {
    const gross = Number(document.getElementById('edit_payroll_gross').value) || 0;
    const basic = Math.round((gross - 2450) / 1.5);
    const house = Math.round(basic / 2);

    const absent = Number(document.getElementById('edit_payroll_absent').value) || 0;
    const present = Number(document.getElementById('edit_payroll_present').value) || 0;
    const holiday = Number(document.getElementById('edit_payroll_holiday').value) || 0;
    const leave = Number(document.getElementById('edit_payroll_leave').value) || 0;
    const otHours = Number(document.getElementById('edit_payroll_ot_hours').value) || 0;

    const modalDaysEl = document.getElementById('edit_payroll_days_in_month');
    const daysInMonth = modalDaysEl ? Number(modalDaysEl.value) || 30 : 30;

    // Absent deduction = (Basic / Days_in_month) * Absent
    const absDed = Math.round((basic / Math.max(daysInMonth, 28)) * absent);

    // OT Hourly Rate under Section 108 BLA 2006: (Basic / 208) * 2 = Basic / 104
    const otRate = Math.round((basic / 104) * 100) / 100;
    const otTk = Math.round(otHours * otRate);

    // Main net salary = Gross - Absent Deduction
    const netSalary = gross - absDed;
    const totalPayable = netSalary + otTk;
    const payableDays = present + holiday + leave;

    const bEl = document.getElementById('modal_calc_basic');
    const hEl = document.getElementById('modal_calc_house');
    const dEl = document.getElementById('modal_calc_abs_ded');
    const rEl = document.getElementById('modal_calc_ot_rate');
    const tEl = document.getElementById('modal_calc_ot_tk');
    const pEl = document.getElementById('modal_calc_payable_days');
    const nEl = document.getElementById('modal_calc_net_salary');
    const totEl = document.getElementById('modal_calc_total_payable');

    if (bEl) bEl.innerText = `৳ ${basic.toLocaleString()}`;
    if (hEl) hEl.innerText = `৳ ${house.toLocaleString()}`;
    if (dEl) dEl.innerText = `৳ ${absDed.toLocaleString()}`;
    if (rEl) rEl.innerText = `৳ ${otRate}/ঘণ্টা`;
    if (tEl) tEl.innerText = `৳ ${otTk.toLocaleString()}`;
    if (pEl) pEl.innerText = `${payableDays} দিন`;
    if (nEl) nEl.innerText = `৳ ${netSalary.toLocaleString()}`;
    if (totEl) totEl.innerText = `৳ ${totalPayable.toLocaleString()}`;
}

async function saveEditedPayrollRecord() {
    const id = document.getElementById('edit_payroll_id').value;
    if (!id) return;

    const modalDaysEl = document.getElementById('edit_payroll_days_in_month');
    const daysInMonth = modalDaysEl ? Number(modalDaysEl.value) || 30 : 30;

    const payload = {
        name: document.getElementById('edit_payroll_name').value.trim(),
        designation: document.getElementById('edit_payroll_designation').value.trim(),
        section: document.getElementById('edit_payroll_section').value.trim(),
        grade: document.getElementById('edit_payroll_grade').value.trim(),
        gross: Number(document.getElementById('edit_payroll_gross').value) || 0,
        present_days: Number(document.getElementById('edit_payroll_present').value) || 0,
        absent_days: Number(document.getElementById('edit_payroll_absent').value) || 0,
        holiday_days: Number(document.getElementById('edit_payroll_holiday').value) || 0,
        leave_days: Number(document.getElementById('edit_payroll_leave').value) || 0,
        ot_hours: Number(document.getElementById('edit_payroll_ot_hours').value) || 0,
        days_in_month: daysInMonth
    };

    try {
        const res = await fetch(`/api/payroll/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success) {
            alert('✅ স্যালারি রেকর্ড সফলভাবে আপডেট করা হয়েছে!');
            const modal = document.getElementById('editPayrollModal');
            if (modal) modal.style.display = 'none';

            // Update in-memory record directly for instant responsiveness
            const rec = currentPayrollRecords.find(r => String(r.id) === String(id));
            if (rec && data.record) {
                Object.assign(rec, data.record);
            }
            const monthStr = document.getElementById('payrollMonthSelect') ? document.getElementById('payrollMonthSelect').value : 'September 2026';
            renderPayrollTable(currentPayrollRecords, monthStr, false);
        } else {
            alert('আপডেট ব্যর্থঃ ' + (data.error || 'অজানা সমস্যা'));
        }
    } catch (e) {
        console.error('Error saving edited payroll:', e);
        alert('সার্ভারের সাথে যোগাযোগে সমস্যা হয়েছে।');
    }
}

function updatePayrollCounters(records, totGross, totOtHours, totOtTk, totDed, totNet, totPayable) {
    const elWorkers = document.getElementById('statTotalWorkers');
    const elGross = document.getElementById('statTotalGross');
    const elOt = document.getElementById('statTotalOT');
    const elDed = document.getElementById('statTotalDeduction');
    const elNet = document.getElementById('statTotalNet');
    const elGrand = document.getElementById('statGrandTotal');

    if (elWorkers) elWorkers.innerText = `${records.length} জন`;
    if (elGross) elGross.innerText = `৳ ${Math.round(totGross).toLocaleString()}`;
    if (elOt) elOt.innerText = `৳ ${Math.round(totOtTk).toLocaleString()} (${totOtHours.toFixed(1)} ঘণ্টা)`;
    if (elDed) elDed.innerText = `৳ ${Math.round(totDed).toLocaleString()}`;
    if (elNet) elNet.innerText = `৳ ${Math.round(totNet).toLocaleString()}`;
    if (elGrand) elGrand.innerText = `৳ ${Math.round(totPayable || (totNet + totOtTk)).toLocaleString()}`;
}

async function exportPayrollToExcel() {
    let recordsToExport = (displayedPayrollRecords && displayedPayrollRecords.length > 0)
        ? displayedPayrollRecords
        : currentPayrollRecords;

    if (currentPayrollSubTab === 'ot') {
        recordsToExport = recordsToExport.filter(r => isOtAllowedSection(r.section));
    }

    if (!recordsToExport || recordsToExport.length === 0) {
        alert('ডাউনলোড করার মতো কোনো ডাটা পাওয়া যায়নি!');
        return;
    }

    const monthTitle = (document.getElementById('salarySheetMonthTitle')?.innerText || document.getElementById('payrollMonthInput')?.value || 'SALARY SHEET').trim();
    const factoryNameEn = document.querySelector('#salarySheetPrintArea .printFactoryNameEn')?.innerText || 'FAIR POLY LTD.';
    const factoryNameBn = document.querySelector('#salarySheetPrintArea .printFactoryNameBn')?.innerText || 'ফেয়ার পলি লিঃ';
    const factoryAddress = document.querySelector('#salarySheetPrintArea .printFactoryAddress')?.innerText || 'কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।';

    try {
        const res = await fetch('/api/payroll/export-excel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                records: recordsToExport,
                sheet_type: currentPayrollSubTab,
                month_title: monthTitle,
                factory_name_en: factoryNameEn,
                factory_name_bn: factoryNameBn,
                factory_address: factoryAddress
            })
        });
        if (!res.ok) {
            throw new Error('Export failed');
        }
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeMonth = monthTitle.replace(/\s+/g, '_');
        const prefix = (currentPayrollSubTab === 'ot')
            ? 'OT_Sheet'
            : (currentPayrollSubTab === 'summary' ? 'Final_Summary_Sheet' : 'Salary_Sheet');
        link.href = url;
        link.download = `${prefix}_${safeMonth}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        console.error('Excel export error:', e);
        alert('❌ এক্সেল ফাইল ডাউনলোড করতে সমস্যা হয়েছে!');
    }
}

function openSalaryPageSetupModal() {
    const modal = document.getElementById('salaryPageSetupModal');
    if (modal) modal.style.display = 'flex';
}

function closeSalaryPageSetupModal(e) {
    const modal = document.getElementById('salaryPageSetupModal');
    if (!modal) return;
    if (!e || e.target.id === 'salaryPageSetupModal' || e.target.classList.contains('btn-close')) {
        modal.style.display = 'none';
    }
}

function printSalarySheetOnly() {
    const paperSize = document.getElementById('salaryPageSize')?.value || 'A4';
    const orientation = document.getElementById('salaryPageOrientation')?.value || 'landscape';
    const margin = document.getElementById('salaryPageMargin')?.value || '6mm';
    const fontSize = document.getElementById('salaryPageFontSize')?.value || '9.5px';

    const activeAreaId = (currentPayrollSubTab === 'ot')
        ? 'otSheetPrintArea'
        : (currentPayrollSubTab === 'summary'
            ? 'summarySheetPrintArea'
            : (currentPayrollSubTab === 'live_mtd' ? 'liveMtdPrintArea' : 'salarySheetPrintArea'));
    const allAreas = ['salarySheetPrintArea', 'otSheetPrintArea', 'summarySheetPrintArea', 'liveMtdPrintArea'];
    const hiddenSelectors = allAreas
        .filter(id => id !== activeAreaId)
        .map(id => `body.print-salary-only #${id}`)
        .join(',\n            ');

    let styleEl = document.getElementById('salaryPrintPageStyle');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'salaryPrintPageStyle';
        document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
        @media print {
            @page {
                size: ${paperSize} ${orientation};
                margin: ${margin};
            }
            body.print-salary-only .top-nav,
            body.print-salary-only .top-module-nav,
            body.print-salary-only .sidebar,
            body.print-salary-only .mobile-doc-indicator,
            body.print-salary-only .mobile-bottom-bar,
            body.print-salary-only #tab-14 .card-header,
            body.print-salary-only #tab-14 .payroll-config-card,
            body.print-salary-only #tab-14 .payroll-summary-grid,
            body.print-salary-only #tab-14 .payroll-filter-bar,
            ${hiddenSelectors},
            body.print-salary-only .no-print {
                display: none !important;
            }
            body.print-salary-only .content-area {
                padding: 0 !important;
                margin: 0 !important;
                background: #ffffff !important;
                overflow: visible !important;
                max-height: none !important;
            }
            body.print-salary-only #tab-14 .card-box {
                border: none !important;
                box-shadow: none !important;
                padding: 0 !important;
                margin: 0 !important;
            }
            body.print-salary-only #${activeAreaId} {
                border: none !important;
                padding: 0 !important;
                margin: 0 !important;
                display: block !important;
            }
            body.print-salary-only #${activeAreaId} table,
            body.print-salary-only #${activeAreaId} table th,
            body.print-salary-only #${activeAreaId} table td {
                font-size: ${fontSize} !important;
            }
        }
    `;

    document.body.classList.add('print-salary-only');
    window.print();
    setTimeout(() => {
        document.body.classList.remove('print-salary-only');
    }, 1000);
}

// ---------------------------------------------------------------------
// 13. DAILY ATTENDANCE & BIOMETRIC LAN SYNC (ZKTECO F19 & ZKTIME.NET)
// ---------------------------------------------------------------------

let currentDailyAttRecords = [];

function loadTodayAttendance() {
    const dateInput = document.getElementById('dailyAttDateInput');
    if (dateInput) dateInput.value = '';
    loadDailyAttendance('');
}

async function loadDailyAttendance(targetDate) {
    const dateInput = document.getElementById('dailyAttDateInput');
    const titleEl = document.getElementById('dailyAttDateTitle');
    const tbody = document.getElementById('dailyAttTableBody');

    if (!targetDate && dateInput && dateInput.value) {
        targetDate = dateInput.value;
    }

    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="11" style="padding:25px; color:#2563eb; font-size:13px; text-align:center;">⏳ স্থায়ী ডাটাবেজ ও ZKTeco মেশিন থেকে পাঞ্চ ডাটা লোড করা হচ্ছে...</td></tr>`;
    }

    try {
        const url = targetDate ? `/api/daily-attendance?date=${encodeURIComponent(targetDate)}` : '/api/daily-attendance';
        const res = await fetch(url);
        const data = await res.json();

        if (data.success) {
            currentDailyAttRecords = data.records || [];
            if (dateInput && data.date) dateInput.value = data.date;
            if (titleEl && data.date) titleEl.innerText = data.date;
            renderFridayDutyModeBar(Boolean(data.is_friday), data.friday_duty_mode || 'general', data.date || '');

            // Populate quick dates dropdown
            const quickSel = document.getElementById('dailyAttQuickDateSelect');
            if (quickSel && data.available_dates && data.available_dates.length > 0) {
                let opts = '<option value="">পূর্ববর্তী তারিখসমূহ...</option>';
                data.available_dates.forEach(d => {
                    opts += `<option value="${d}" ${d === data.date ? 'selected' : ''}>${d}</option>`;
                });
                quickSel.innerHTML = opts;
            }

            // Update Counters
            const s = data.summary || {};
            const elTot = document.getElementById('dailyStatTotalWorkers');
            const elPres = document.getElementById('dailyStatPresent');
            const elLate = document.getElementById('dailyStatLate');
            const elAbs = document.getElementById('dailyStatAbsent');
            const elDay = document.getElementById('dailyStatDayShift');
            const elNight = document.getElementById('dailyStatNightShift');
            const elOT = document.getElementById('dailyStatOT');
            const elPun = document.getElementById('dailyStatPunches');

            if (elTot) elTot.innerText = `${s.total_workers || 0} জন`;
            if (elPres) elPres.innerText = `${s.present_count || 0} জন`;
            if (elLate) elLate.innerText = `${s.late_count || 0} জন`;
            if (elAbs) elAbs.innerText = `${s.absent_count || 0} জন`;
            if (elDay) elDay.innerText = `${s.day_shift_count || 0} জন`;
            if (elNight) elNight.innerText = `${s.night_shift_count || 0} জন`;
            if (elOT) elOT.innerText = `${s.total_ot_hours || 0} ঘণ্টা`;
            if (elPun) elPun.innerText = `${s.total_punches || 0} টি`;

            // Update live status pills & IP inputs from server response
            const ipIn = document.getElementById('zkDeviceIpInput');
            const portIn = document.getElementById('zkDevicePortInput');
            const devIp = data.device_ip || '192.168.0.199';
            const devPort = data.device_port || 4370;
            if (ipIn && document.activeElement !== ipIn) ipIn.value = devIp;
            if (portIn && document.activeElement !== portIn) portIn.value = devPort;

            const devPill = document.getElementById('deviceStatusPill');
            if (devPill) {
                if (data.device_online) {
                    devPill.style.background = '#dcfce7';
                    devPill.style.color = '#15803d';
                    devPill.innerHTML = `<span>🟢</span><span>মেশিন লাইভ অনলাইন (${devIp}:${devPort})</span>`;
                } else {
                    devPill.style.background = '#fef3c7';
                    devPill.style.color = '#b45309';
                    devPill.innerHTML = `<span>🟡</span><span>মেশিন অফলাইন (${devIp}:${devPort})</span>`;
                }
            }

            const dbPill = document.getElementById('zkDbStatusPill');
            if (dbPill) {
                const savedCnt = data.total_saved_punches || 0;
                const savedDays = data.total_saved_days || 0;
                dbPill.innerHTML = `<span>💾</span><span>স্থায়ী পাঞ্চ ডাটাবেজ: ${savedCnt.toLocaleString()}টি পাঞ্চ (${savedDays} দিন) সংরক্ষিত ✅</span>`;
            }

            const latestBadge = document.getElementById('latestPunchBadge');
            if (latestBadge) {
                latestBadge.innerHTML = `<span>🕒</span><span>সর্বশেষ প্রাপ্ত পাঞ্চ: ${data.latest_punch || 'এখনো সিঙ্ক হয়নি'}</span>`;
            }

            const autoBadge = document.getElementById('autoSyncBadge');
            if (autoBadge) {
                const chkInfo = data.last_success_time
                    ? `অটো-সিঙ্ক চালু | সর্বশেষ সিঙ্ক: ${data.last_success_time}`
                    : (data.last_auto_check ? `অটো-সিঙ্ক চালু | চেক: ${data.last_auto_check}` : 'অটো-সিঙ্ক চালু (মেশিন অনলাইন হলেই অটো সেভ)');
                autoBadge.innerHTML = `<span>🤖</span><span>${chkInfo}</span>`;
            }

            const qBadge = document.getElementById('pendingQueueBadge');
            if (qBadge) {
                const pendingIds = data.pending_transfer_ids || [];
                if (pendingIds.length > 0) {
                    qBadge.style.display = 'inline-flex';
                    qBadge.innerHTML = `<span>⏳</span><span>মেশিনে পাঠানোর কিউ (${pendingIds.length}): ${pendingIds.join(', ')}</span>`;
                } else {
                    qBadge.style.display = 'none';
                }
            }

            // If 0 punches on this date or future date, show helper notification banner
            const noticeBox = document.getElementById('zkSyncNotice');
            if (noticeBox) {
                const isFutureDate = data.today_date && data.date && data.date > data.today_date;
                if (isFutureDate) {
                    const jumpDate = data.today_date || data.latest_available_date;
                    noticeBox.innerHTML = `
                        <div style="color:#b91c1c;">
                            ⚠️ <strong>আপনি ভবিষ্যতের তারিখ (${data.date}) সিলেক্ট করেছেন!</strong> আজকের তারিখ হলো <strong>${data.today_date}</strong> (সর্বশেষ পাঞ্চ: ${data.latest_punch || data.latest_available_date || 'নেই'})।<br>
                            আজকের আসল হাজিরা দেখতে ডানপাশের <strong>📅 আজকের হাজিরা দেখুন</strong> বাটনে ক্লিক করুন।
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="btn btn-sm" onclick="loadDailyAttendance('${jumpDate}')" style="background:#dc2626; color:white; font-size:12px; font-weight:bold; border:none;">📅 আজকের হাজিরা (${jumpDate}) দেখুন</button>
                        </div>
                    `;
                } else if ((s.total_punches || 0) === 0) {
                    const hasPrevDate = data.latest_available_date && data.latest_available_date !== data.date && (data.available_dates || []).length > 0;
                    noticeBox.innerHTML = `
                        <div>
                            ⚠️ <strong>${data.date} তারিখে কোনো ফিঙ্গারপ্রিন্ট পাঞ্চ সংরক্ষিত নেই।</strong><br>
                            ১. মেশিন (${devIp}:${devPort}) একই নেটওয়ার্কে থাকলে <strong>⚡ মেশিন থেকে লাইভ সিঙ্ক ও সেভ</strong> বাটনে ক্লিক করুন (ZKTime.Net ছাড়াই সরাসরি সেভ হবে)।<br>
                            ২. অথবা পেনড্রাইভ থেকে <strong>📥 USB (.dat/.csv) আপলোড</strong> করে যেকোনো তারিখের পাঞ্চ ইমপোর্ট করুন।
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            ${hasPrevDate ? `<button type="button" class="btn btn-sm" onclick="loadDailyAttendance('${data.latest_available_date}')" style="background:#2563eb; color:white; font-size:12px; border:none;">📅 সর্বশেষ ডাটা (${data.latest_available_date}) দেখুন</button>` : ''}
                            <button type="button" class="btn btn-sm" onclick="syncZKLivePunches()" style="background:#16a34a; color:white; font-size:12px; border:none;">⚡ লাইভ সিঙ্ক</button>
                        </div>
                    `;
                } else {
                    noticeBox.innerHTML = `
                        <div>
                            ✅ <strong>${data.date} তারিখের মোট ${s.total_punches} টি ফিঙ্গারপ্রিন্ট পাঞ্চ স্থায়ী ডাটাবেজ থেকে প্রদর্শিত হচ্ছে।</strong>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary" onclick="loadDailyAttendance()" style="background:#16a34a; border:none; color:white; font-size:12px;">🔄 রিফ্রেশ করুন</button>
                    `;
                }
            }

            populateDailySectionFilter(currentDailyAttRecords);
            renderDailyAttendanceTable(currentDailyAttRecords);
        } else {
            if (tbody) tbody.innerHTML = `<tr><td colspan="11" style="padding:25px; color:#dc2626; font-size:13px; text-align:center;">❌ ডাটা লোড করতে সমস্যা হয়েছে।</td></tr>`;
        }
    } catch (err) {
        console.error('Error loading daily attendance:', err);
        if (tbody) tbody.innerHTML = `<tr><td colspan="11" style="padding:25px; color:#dc2626; font-size:13px; text-align:center;">❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।</td></tr>`;
    }
}

function onQuickDateSelectChanged() {
    const sel = document.getElementById('dailyAttQuickDateSelect');
    if (sel && sel.value) {
        const dateInput = document.getElementById('dailyAttDateInput');
        if (dateInput) dateInput.value = sel.value;
        loadDailyAttendance(sel.value);
    }
}

async function saveZKSettings() {
    const ipEl = document.getElementById('zkDeviceIpInput');
    const portEl = document.getElementById('zkDevicePortInput');
    const device_ip = ipEl ? ipEl.value.trim() : '192.168.0.199';
    const device_port = portEl ? parseInt(portEl.value, 10) || 4370 : 4370;
    try {
        const res = await fetch('/api/zk-settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ device_ip, device_port })
        });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
            await loadDailyAttendance();
        } else {
            alert('⚠️ সেটিংস সেভ করা যায়নি।');
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function uploadUsbPunchFile(inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    const noticeBox = document.getElementById('zkSyncNotice');
    if (noticeBox) {
        noticeBox.innerHTML = `<div>⏳ <strong>USB ফাইল (${file.name}) থেকে পাঞ্চ ডেটা পড়া এবং স্থায়ী ডাটাবেজে সেভ করা হচ্ছে...</strong></div>`;
    }
    try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/import-usb-punches', { method: 'POST', body: fd });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
            const latestDate = data.latest_punch ? data.latest_punch.slice(0, 10) : '';
            await loadDailyAttendance(latestDate || undefined);
        } else {
            alert(`⚠️ ${data.message || 'ফাইল ইমপোর্ট ব্যর্থ হয়েছে।'}`);
            await loadDailyAttendance();
        }
    } catch (e) {
        console.error('USB import error:', e);
        alert('❌ USB ফাইল আপলোড করতে সমস্যা হয়েছে।');
        await loadDailyAttendance();
    } finally {
        inputEl.value = '';
    }
}

let _isSyncingZK = false;

async function syncZKLivePunches() {
    if (_isSyncingZK) return;
    _isSyncingZK = true;
    const btn = document.getElementById('btnSyncZKLive');
    const origTxt = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.7';
        btn.innerHTML = '⏳ সিঙ্ক হচ্ছে...';
    }
    const ipEl = document.getElementById('zkDeviceIpInput');
    const portEl = document.getElementById('zkDevicePortInput');
    const devLabel = `${ipEl ? ipEl.value.trim() : '192.168.0.199'}:${portEl ? portEl.value.trim() : '4370'}`;
    const noticeBox = document.getElementById('zkSyncNotice');
    if (noticeBox) {
        noticeBox.innerHTML = `<div>⏳ <strong>ZKTeco মেশিন (${devLabel}) চেক ও লাইভ পাঞ্চ ডাউনলোড করা হচ্ছে...</strong></div>`;
    }
    try {
        const res = await fetch('/api/sync-zk-device', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
            // If user had a future date selected, jump automatically to latest synced date (today)
            const dateInput = document.getElementById('dailyAttDateInput');
            const latestDate = data.latest_punch ? String(data.latest_punch).slice(0, 10) : '';
            if (dateInput && latestDate && dateInput.value && dateInput.value > latestDate) {
                dateInput.value = latestDate;
                await loadDailyAttendance(latestDate);
                return;
            }
        } else {
            alert(`⚠️ ${data.message}\n\n💡 পরামর্শ: মেশিন অনলাইন হওয়ামাত্রই ব্যাকগ্রাউন্ড অটো-সিঙ্ক নিজ থেকেই সব পাঞ্চ সেভ করে নেবে। আর IP বদলে থাকলে "🔍 অটো-খুঁজুন" বাটনে ক্লিক করুন।`);
        }
        await loadDailyAttendance();
    } catch (e) {
        console.error('Sync error:', e);
        alert('❌ লোকাল সার্ভারের সাথে যোগাযোগ করা যায়নি।');
        await loadDailyAttendance();
    } finally {
        _isSyncingZK = false;
        if (btn) {
            btn.disabled = false;
            btn.style.opacity = '1';
            btn.innerHTML = origTxt;
        }
    }
}

async function discoverZKDevice() {
    const btn = document.getElementById('btnDiscoverZK');
    const origTxt = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ খুঁজছে...';
    }
    const noticeBox = document.getElementById('zkSyncNotice');
    if (noticeBox) {
        noticeBox.innerHTML = `<div>🔍 <strong>পুরো LAN নেটওয়ার্কে (192.168.0.1–254, পোর্ট 4370) ZKTeco মেশিন খোঁজা হচ্ছে... ২-৩ সেকেন্ড অপেক্ষা করুন।</strong></div>`;
    }
    try {
        const res = await fetch('/api/zk-discover', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
            const ipEl = document.getElementById('zkDeviceIpInput');
            if (ipEl && data.selected_ip) ipEl.value = data.selected_ip;
            alert(`✅ ${data.message}`);
        } else {
            alert(`⚠️ ${data.message}`);
        }
        await loadDailyAttendance();
    } catch (e) {
        alert('❌ নেটওয়ার্ক স্ক্যান করতে সমস্যা হয়েছে।');
        await loadDailyAttendance();
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = origTxt;
        }
    }
}

async function checkZKDevice() {
    const statusMsg = document.getElementById('syncStatusMsg');
    const pill = document.getElementById('deviceStatusPill');
    const ipEl = document.getElementById('zkDeviceIpInput');
    const portEl = document.getElementById('zkDevicePortInput');
    const devLabel = `${ipEl ? ipEl.value.trim() : '192.168.0.199'}:${portEl ? portEl.value.trim() : '4370'}`;

    if (statusMsg) {
        statusMsg.innerText = `⏳ ZKTeco ডিভাইসে (${devLabel}) কানেকশন টেস্ট করা হচ্ছে...`;
        statusMsg.style.color = '#2563eb';
    }

    try {
        const res = await fetch('/api/check-zk-device');
        const data = await res.json();
        const ipPort = `${data.device_ip || '192.168.0.199'}:${data.device_port || 4370}`;

        if (pill) {
            if (data.device_online) {
                pill.style.background = '#dcfce7';
                pill.style.color = '#15803d';
                pill.innerHTML = `<span>🟢</span><span>মেশিন লাইভ অনলাইন (${ipPort})</span>`;
            } else {
                pill.style.background = '#fef3c7';
                pill.style.color = '#b45309';
                pill.innerHTML = `<span>🟡</span><span>মেশিন অফলাইন (${ipPort})</span>`;
            }
        }

        const dbPill = document.getElementById('zkDbStatusPill');
        if (dbPill) {
            dbPill.innerHTML = `<span>💾</span><span>স্থায়ী পাঞ্চ ডাটাবেজ: ${(data.total_saved_punches || 0).toLocaleString()}টি পাঞ্চ (${data.total_saved_days || 0} দিন) সংরক্ষিত ✅</span>`;
        }

        const latestBadge = document.getElementById('latestPunchBadge');
        if (latestBadge) {
            latestBadge.innerHTML = `<span>🕒</span><span>সর্বশেষ প্রাপ্ত পাঞ্চ: ${data.latest_punch || 'এখনো সিঙ্ক হয়নি'}</span>`;
        }

        if (statusMsg) {
            statusMsg.innerText = `তথ্য: ${data.message} ${data.latest_punch ? `| সর্বশেষ পাঞ্চ: ${data.latest_punch}` : ''}`;
            statusMsg.style.color = data.device_online ? '#16a34a' : '#b45309';
        }

        if (data.is_cloud_render) {
            if (pill) {
                pill.style.background = '#e0f2fe';
                pill.style.color = '#0369a1';
                pill.innerHTML = `<span>☁️</span><span>ক্লাউড লাইভ মোড (অফিস পিসি থেকে অটো-সিঙ্ক)</span>`;
            }
            alert(`${data.message}\n\nস্থায়ী ডাটাবেজ: ${(data.total_saved_punches || 0).toLocaleString()}টি পাঞ্চ (${data.total_saved_days || 0} দিন)\nসর্বশেষ পাঞ্চ: ${data.latest_punch || 'নেই'}`);
            return;
        }

        const devDetails = data.device_online
            ? `\nডিভাইস মডেল: ${data.device_name || 'ZKTeco'}\nমেশিনে পাঞ্চ রেকর্ড: ${(data.device_records || 0).toLocaleString()}টি (ইউজার: ${data.device_users || 0} জন)`
            : '';
        alert(`ডিভাইস স্ট্যাটাস:\nআইপি: ${ipPort}\nকানেকশন: ${data.device_online ? 'সফল (অনলাইন) ✅' : 'আনরিচেবল (অফলাইন)'}${devDetails}\nস্থায়ী ডাটাবেজ (biometric_punches): ${(data.total_saved_punches || 0).toLocaleString()}টি পাঞ্চ (${data.total_saved_days || 0} দিন)\nসর্বশেষ পাঞ্চ: ${data.latest_punch || 'নেই'}`);
    } catch (e) {
        console.error('Check ZK Device error:', e);
        if (statusMsg) {
            statusMsg.innerText = '❌ ডিভাইস কানেকশন চেক করতে ব্যর্থ হয়েছে।';
            statusMsg.style.color = '#dc2626';
        }
    }
}

function populateDailySectionFilter(records) {
    const sel = document.getElementById('dailyAttSectionFilter');
    if (!sel) return;
    const curVal = sel.value;
    const secs = new Set();
    records.forEach(r => {
        if (r.section) secs.add(r.section.trim());
    });
    let html = '<option value="">সকল সেকশন (All)</option>';
    Array.from(secs).sort().forEach(sec => {
        html += `<option value="${sec}">${sec}</option>`;
    });
    sel.innerHTML = html;
    if (curVal) sel.value = curVal;
}

function filterDailyAttendanceTable() {
    const searchVal = (document.getElementById('dailyAttSearch') ? document.getElementById('dailyAttSearch').value : '').toLowerCase().trim();
    const statusVal = (document.getElementById('dailyAttStatusFilter') ? document.getElementById('dailyAttStatusFilter').value : '').trim();
    const shiftVal = (document.getElementById('dailyAttShiftFilter') ? document.getElementById('dailyAttShiftFilter').value : '').trim();
    const secVal = (document.getElementById('dailyAttSectionFilter') ? document.getElementById('dailyAttSectionFilter').value : '').trim();

    if (!currentDailyAttRecords) return;

    const filtered = currentDailyAttRecords.filter(r => {
        const cardMatch = r.card_no && String(r.card_no).toLowerCase().includes(searchVal);
        const nameMatch = r.name && String(r.name).toLowerCase().includes(searchVal);
        const desigMatch = r.designation && String(r.designation).toLowerCase().includes(searchVal);
        const secMatch = r.section && String(r.section).toLowerCase().includes(searchVal);

        const matchSearch = !searchVal || cardMatch || nameMatch || desigMatch || secMatch;
        const matchStatus = !statusVal || (r.status === statusVal);
        const matchShift = !shiftVal || (r.shift_type === shiftVal);
        const matchSection = !secVal || (r.section && r.section.trim() === secVal);

        return matchSearch && matchStatus && matchShift && matchSection;
    });

    renderDailyAttendanceTable(filtered);
}

function resetDailyAttFilter() {
    const sInput = document.getElementById('dailyAttSearch');
    const stSel = document.getElementById('dailyAttStatusFilter');
    const shSel = document.getElementById('dailyAttShiftFilter');
    const secSel = document.getElementById('dailyAttSectionFilter');
    if (sInput) sInput.value = '';
    if (stSel) stSel.value = '';
    if (shSel) shSel.value = '';
    if (secSel) secSel.value = '';
    renderDailyAttendanceTable(currentDailyAttRecords);
}

function renderDailyAttendanceTable(records) {
    const tbody = document.getElementById('dailyAttTableBody');
    if (!tbody) return;

    if (!records || records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="13" style="padding:25px; color:#64748b; font-size:13px; text-align:center;">কোনো কর্মীর হাজিরা ডাটা পাওয়া যায়নি বা ফিল্টারের সাথে মিলেনি।</td></tr>`;
        return;
    }

    let rowsHtml = '';
    records.forEach((r, idx) => {
        let statusBadge = '';
        if (r.status === 'Present') {
            statusBadge = `<span style="background:#dcfce7; color:#15803d; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px;">✅ ${r.status_bn || 'উপস্থিত'}</span>`;
        } else if (r.status === 'Late') {
            statusBadge = `<span style="background:#fef3c7; color:#b45309; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px;">⏰ ${r.status_bn || 'বিলম্ব'}</span>`;
        } else if (r.status === 'NightPending') {
            statusBadge = `<span style="background:#f5f3ff; color:#6d28d9; border:1px solid #ddd6fe; padding:3px 8px; border-radius:12px; font-weight:700; font-size:11px;">🌙 ${r.status_bn || 'নাইট শিফট (রাত ৮টায়)'}</span>`;
        } else if (r.status === 'Holiday') {
            statusBadge = `<span style="background:#f3e8ff; color:#6d28d9; border:1px solid #d8b4fe; padding:3px 8px; border-radius:12px; font-weight:700; font-size:11px; display:inline-block; max-width:165px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; vertical-align:middle;" title="${r.status_bn || 'হলিডে'}">🎉 ${r.status_bn || 'হলিডে'}</span>`;
        } else if (r.status === 'Weekend') {
            statusBadge = `<span style="background:#e0f2fe; color:#0369a1; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px;">🏖️ ${r.status_bn || 'সাপ্তাহিক ছুটি'}</span>`;
        } else if (r.status === 'Leave') {
            statusBadge = `<span style="background:#f0fdf4; color:#0f766e; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px;">📝 ${r.status_bn || 'ছুটি'}</span>`;
        } else if (r.status === 'Future') {
            statusBadge = `<span style="background:#f1f5f9; color:#475569; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px;">📅 ${r.status_bn || 'ভবিষ্যৎ তারিখ'}</span>`;
        } else {
            statusBadge = `<span style="background:#fee2e2; color:#b91c1c; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px;">❌ ${r.status_bn || 'অনুপস্থিত'}</span>`;
        }

        let shiftBadge = '-';
        if (r.is_friday_duty) {
            shiftBadge = `<span style="background:#fef3c7; color:#92400e; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px; border:1px solid #fcd34d; display:inline-block; white-space:nowrap;">📅 শুক্রবার ডিউটি</span>`;
        } else if (r.shift_type === 'Day') {
            shiftBadge = `<span style="background:#fefce8; color:#854d0e; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px; border:1px solid #fef08a; display:inline-block; white-space:nowrap;">☀️ ডে শিফট</span>`;
        } else if (r.shift_type === 'Holiday') {
            shiftBadge = `<span style="background:#f3e8ff; color:#6d28d9; padding:3px 8px; border-radius:12px; font-weight:700; font-size:11px; border:1px solid #d8b4fe; display:inline-block; white-space:nowrap;">${r.shift_badge || '🎉 হলিডে'}</span>`;
        } else if (r.shift_type === 'Night') {
            shiftBadge = `<span style="background:#f5f3ff; color:#6d28d9; padding:3px 8px; border-radius:12px; font-weight:600; font-size:11px; border:1px solid #ddd6fe; display:inline-block; white-space:nowrap;">🌙 নাইট শিফট</span>`;
        }

        let otDisplay = `<span style="color:#64748b; font-size:11px;">০ ঘণ্টা</span>`;
        if (r.ot_hours && r.ot_hours > 0) {
            otDisplay = `<span style="background:#fff7ed; color:#c2410c; padding:2px 8px; border-radius:6px; font-weight:bold; font-size:12px; border:1px solid #ffedd5; display:inline-block; white-space:nowrap;">⚡ ${r.ot_hours} ঘণ্টা</span>`;
        }

        rowsHtml += `
            <tr style="border-bottom:1px solid #cbd5e1; ${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
                <td style="border:1px solid #cbd5e1; padding:5px 3px;">${idx + 1}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:bold; color:#0f172a;">${r.card_no}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:left; font-weight:500;">
                    <a href="javascript:void(0)" onclick="openIndividualMonthlyAttModal('${r.card_no}')" style="color:#1d4ed8; text-decoration:none; font-weight:bold;" title="১-ক্লিকে পুরো মাসের হাজিরা বিস্তারিত দেখুন">
                        ${r.name} <span style="font-size:11px; color:#0284c7;">👁️</span>
                    </a>
                </td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px;">${r.designation}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; font-size:11px;">${r.section}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px;">${shiftBadge}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; font-weight:600; color:${r.in_time && r.in_time !== '-' && r.in_time !== '—' ? '#047857' : '#94a3b8'}; white-space:nowrap;">${r.in_time}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; font-weight:600; color:${r.out_time && r.out_time !== '-' && r.out_time !== '—' ? '#1d4ed8' : '#94a3b8'}; white-space:nowrap;">${r.out_time}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; font-size:11px;">${r.duration}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px;">${otDisplay}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:bold;">${r.punch_count}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px;">${statusBadge}</td>
                <td class="no-print" style="border:1px solid #cbd5e1; padding:4px 6px; white-space:nowrap;">
                    <button type="button" class="btn btn-sm" style="background:#7c3aed; color:white; border:none; padding:3px 7px; border-radius:4px; font-size:11px; font-weight:bold; cursor:pointer; margin-right:3px;" onclick="openManualAttModal('${r.card_no}')" title="ম্যানুয়াল ইন/আউট, অনুপস্থিত বা শুক্রবার ডিউটি সেট করুন">
                        ✏️ এডিট
                    </button>
                    ${(r.status === 'Present' || r.status === 'Late') ? `<button type="button" class="btn btn-sm" style="background:#dc2626; color:white; border:none; padding:3px 7px; border-radius:4px; font-size:11px; font-weight:bold; cursor:pointer; margin-right:3px;" onclick="quickMarkManualAbsent('${r.card_no}', '${(r.name || '').replace(/'/g, "\\'")}')" title="ভুলবশত প্রেজেন্ট বাতিল করে ১-ক্লিকে অনুপস্থিত (Absent) করুন">❌ অ্যাবসেন্ট</button>` : ''}
                    <button type="button" class="btn btn-sm" style="background:#0284c7; color:white; border:none; padding:3px 7px; border-radius:4px; font-size:11px; font-weight:bold; cursor:pointer; margin-right:3px;" onclick="openIndividualMonthlyAttModal('${r.card_no}')" title="১-ক্লিকে এই কর্মীর পুরো মাসের হাজিরা দেখুন">
                        👁️ বিস্তারিত
                    </button>
                    <button type="button" class="btn btn-sm" style="background:#0f172a; color:white; border:none; padding:3px 7px; border-radius:4px; font-size:11px; font-weight:bold; cursor:pointer;" onclick="quickPrintIndividualAtt('${r.card_no}')" title="১-ক্লিকে এই কর্মীর মাসিক হাজিরা / জব কার্ড প্রিন্ট করুন">
                        🖨️
                    </button>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = rowsHtml;
}

function _ampmTo24h(tStr) {
    if (!tStr) return '';
    const m = String(tStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return '';
    let hh = parseInt(m[1], 10);
    const mm = m[2];
    const ap = m[3].toUpperCase();
    if (ap === 'PM' && hh < 12) hh += 12;
    if (ap === 'AM' && hh === 12) hh = 0;
    return `${String(hh).padStart(2, '0')}:${mm}`;
}

function openManualAttModal(cardNo) {
    const modal = document.getElementById('manualAttModal');
    if (!modal) return;

    const dateInput = document.getElementById('dailyAttDateInput');
    const curDate = (dateInput && dateInput.value) ? dateInput.value : new Date().toISOString().slice(0, 10);
    const manDate = document.getElementById('man_date');
    if (manDate) manDate.value = curDate;

    // Populate employee dropdown
    const empSel = document.getElementById('man_emp_id');
    if (empSel) {
        const list = (allEmployees && allEmployees.length > 0)
            ? allEmployees.map(e => ({ id: e.emp_id_en, name: e.name_bn || e.name_en, sec: e.section_en || e.section_bn }))
            : (currentDailyAttRecords || []).map(r => ({ id: r.card_no, name: r.name, sec: r.section }));
        empSel.innerHTML = list.map(e => `<option value="${e.id}">${e.id} — ${e.name} (${e.sec || ''})</option>`).join('');
    }

    const modeEl = document.getElementById('man_mode');
    if (modeEl) modeEl.value = 'single';
    const rangeChk = document.getElementById('man_is_range');
    if (rangeChk) rangeChk.checked = false;
    const endDateEl = document.getElementById('man_end_date');
    if (endDateEl) endDateEl.value = curDate;
    onManualRangeToggle();
    onManualAttModeChange();

    const delBtn = document.getElementById('btnDeleteManualAtt');
    if (delBtn) delBtn.style.display = 'none';

    let existingRec = null;
    if (cardNo && currentDailyAttRecords) {
        existingRec = currentDailyAttRecords.find(r => String(r.card_no) === String(cardNo));
    }

    if (cardNo && empSel) empSel.value = String(cardNo);

    const shiftEl = document.getElementById('man_shift');
    const inEl = document.getElementById('man_in_time');
    const outEl = document.getElementById('man_out_time');
    const otEl = document.getElementById('man_ot_override');
    const noteEl = document.getElementById('man_note');

    const selEmpObj = (allEmployees || []).find(e => String(e.emp_id_en || '').trim() === String(cardNo || '').trim());
    const isHoEmp = selEmpObj && /office/i.test(selEmpObj.section_en || '');
    const defDayIn = isHoEmp ? '09:00' : '08:00';
    const defDayOut = isHoEmp ? '18:00' : '17:00';

    const friModeEl = document.getElementById('man_friday_mode');
    const statusOvEl = document.getElementById('man_status_override');
    if (existingRec && existingRec.is_manual) {
        if (statusOvEl) statusOvEl.value = (existingRec.status_override === 'Absent' || existingRec.status === 'Absent') ? 'Absent' : 'Present';
        if (shiftEl) shiftEl.value = existingRec.shift_type === 'Night' ? 'Night' : 'Day';
        if (inEl) inEl.value = existingRec.manual_in_raw || _ampmTo24h(existingRec.in_time) || defDayIn;
        if (outEl) outEl.value = existingRec.manual_out_raw || _ampmTo24h(existingRec.out_time) || defDayOut;
        if (otEl) otEl.value = (existingRec.manual_ot_override !== null && existingRec.manual_ot_override !== undefined) ? existingRec.manual_ot_override : '';
        if (noteEl) noteEl.value = existingRec.manual_note || '';
        if (friModeEl) friModeEl.value = (existingRec.friday_duty_mode === 'ot') ? 'ot' : 'general';
        if (delBtn) delBtn.style.display = 'inline-block';
    } else if (existingRec) {
        if (statusOvEl) statusOvEl.value = 'Present';
        const isNight = existingRec.shift_type === 'Night';
        if (shiftEl) shiftEl.value = isNight ? 'Night' : 'Day';
        if (inEl) inEl.value = _ampmTo24h(existingRec.in_time) || (isNight ? '20:00' : defDayIn);
        if (outEl) outEl.value = _ampmTo24h(existingRec.out_time) || (isNight ? '04:00' : defDayOut);
        if (otEl) otEl.value = '';
        if (noteEl) noteEl.value = '';
        if (friModeEl) friModeEl.value = (existingRec.friday_duty_mode === 'ot') ? 'ot' : (currentDailyFridayMode || 'general');
    } else {
        if (statusOvEl) statusOvEl.value = 'Present';
        if (shiftEl) shiftEl.value = 'Day';
        if (inEl) inEl.value = defDayIn;
        if (outEl) outEl.value = defDayOut;
        if (otEl) otEl.value = '';
        if (noteEl) noteEl.value = '';
        if (friModeEl) friModeEl.value = currentDailyFridayMode || 'general';
    }

    onManualDateChange();
    onManualStatusChange();
    modal.style.display = 'flex';
}

function closeManualAttModal(e) {
    if (e && e.target && e.target.id !== 'manualAttModal') return;
    const modal = document.getElementById('manualAttModal');
    if (modal) modal.style.display = 'none';
}

function onManualAttModeChange() {
    const mode = document.getElementById('man_mode')?.value || 'single';
    const singleWrap = document.getElementById('man_single_wrap');
    const secWrap = document.getElementById('man_section_wrap');
    const delBtn = document.getElementById('btnDeleteManualAtt');
    if (singleWrap) singleWrap.style.display = (mode === 'single') ? 'block' : 'none';
    if (secWrap) secWrap.style.display = (mode === 'section') ? 'block' : 'none';
    if (delBtn && mode === 'section') delBtn.style.display = 'none';
}

function onManualRangeToggle() {
    const isRange = document.getElementById('man_is_range')?.checked || false;
    const wrap = document.getElementById('man_range_wrap');
    const lbl = document.getElementById('man_date_label');
    const delBtn = document.getElementById('btnDeleteManualAtt');
    const endEl = document.getElementById('man_end_date');
    const startVal = document.getElementById('man_date')?.value || '';
    if (wrap) wrap.style.display = isRange ? 'block' : 'none';
    if (lbl) lbl.textContent = isRange ? '📅 শুরুর তারিখ (From Date):' : '📅 তারিখ (Date):';
    if (isRange && endEl && (!endEl.value || endEl.value < startVal)) {
        endEl.value = startVal;
    }
    if (isRange && delBtn) delBtn.style.display = 'none';
    updateManualRangeSummary();
}

function updateManualRangeSummary() {
    const isRange = document.getElementById('man_is_range')?.checked || false;
    const box = document.getElementById('man_range_summary');
    if (!isRange || !box) return;
    const f = document.getElementById('man_date')?.value || '';
    const t = document.getElementById('man_end_date')?.value || f;
    const skipFri = document.getElementById('man_skip_fridays')?.checked || false;
    if (!f || !t || t < f) {
        box.innerText = '⚠️ শেষ তারিখ শুরুর তারিখের আগে হতে পারবে না';
        return;
    }
    const d1 = new Date(f + 'T00:00:00');
    const d2 = new Date(t + 'T00:00:00');
    let total = 0, fri = 0;
    const cur = new Date(d1);
    while (cur <= d2 && total < 100) {
        total++;
        if (cur.getDay() === 5) fri++;
        cur.setDate(cur.getDate() + 1);
    }
    const workDays = skipFri ? (total - fri) : total;
    box.innerText = `📆 মোট ${toBnNum(total)} দিন (${skipFri ? `শুক্রবার ${toBnNum(fri)} দিন বাদে ≈ ${toBnNum(workDays)} কর্মদিবস` : 'শুক্রবারসহ'})`;
}

let currentDailyFridayMode = 'general';

function renderFridayDutyModeBar(isFriday, dutyMode, dateStr) {
    const bar = document.getElementById('fridayDutyModeBar');
    if (!bar) return;
    currentDailyFridayMode = (dutyMode === 'ot') ? 'ot' : 'general';
    if (!isFriday) {
        bar.style.display = 'none';
        return;
    }
    bar.style.display = 'flex';
    const lbl = document.getElementById('fridayDutyBarDateLbl');
    if (lbl) lbl.innerText = `শুক্রবার (${dateStr})`;
    const btnGen = document.getElementById('btnFriModeGeneral');
    const btnOt = document.getElementById('btnFriModeOt');
    if (btnGen) {
        const activeGen = (currentDailyFridayMode === 'general');
        btnGen.style.background = activeGen ? '#0284c7' : '#ffffff';
        btnGen.style.color = activeGen ? '#ffffff' : '#0369a1';
    }
    if (btnOt) {
        const activeOt = (currentDailyFridayMode === 'ot');
        btnOt.style.background = activeOt ? '#ea580c' : '#ffffff';
        btnOt.style.color = activeOt ? '#ffffff' : '#c2410c';
    }
}

async function setFridayDutyMode(mode) {
    const dateVal = document.getElementById('dailyAttDateInput')?.value || '';
    if (!dateVal) return;
    try {
        const res = await fetch('/api/friday-duty-mode', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ friday_date: dateVal, duty_mode: mode })
        });
        const data = await res.json();
        if (data.success) {
            renderFridayDutyModeBar(true, data.duty_mode, dateVal);
            await loadDailyAttendance(dateVal);
            if (typeof loadDashboard === 'function') loadDashboard(true);
        } else {
            alert('⚠️ ' + (data.message || 'সেট করা যায়নি।'));
        }
    } catch (err) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

function onManualStatusChange() {
    const statusOv = document.getElementById('man_status_override')?.value || 'Present';
    const isAbsent = (statusOv === 'Absent');
    const absBanner = document.getElementById('man_absent_banner');
    const friBanner = document.getElementById('man_friday_banner');
    const saveBtn = document.getElementById('btnSaveManualAtt');
    if (absBanner) absBanner.style.display = isAbsent ? 'block' : 'none';
    document.querySelectorAll('#manualAttModal .man-present-field').forEach(el => {
        if (el.id === 'man_friday_mode_wrap') return;
        el.style.display = isAbsent ? 'none' : '';
    });
    if (isAbsent) {
        if (friBanner) friBanner.style.display = 'none';
        const fmw = document.getElementById('man_friday_mode_wrap');
        if (fmw) fmw.style.display = 'none';
        if (saveBtn) {
            saveBtn.innerText = '❌ ম্যানুয়াল অনুপস্থিত (Absent) সেভ করুন';
            saveBtn.style.background = '#dc2626';
            saveBtn.style.borderColor = '#dc2626';
        }
    } else {
        if (saveBtn) {
            saveBtn.innerText = '💾 ম্যানুয়াল হাজিরা সেভ করুন';
            saveBtn.style.background = '#7c3aed';
            saveBtn.style.borderColor = '#7c3aed';
        }
        onManualDateChange();
    }
}

async function quickMarkManualAbsent(cardNo, empName) {
    const dateVal = document.getElementById('dailyAttDateInput')?.value || '';
    if (!dateVal || !cardNo) return;
    if (!confirm(`কর্মী ID ${cardNo} (${empName})-কে ${dateVal} তারিখে ভুলবশত প্রেজেন্ট বাতিল করে "অনুপস্থিত (Absent)" হিসেবে সেভ করবেন?`)) return;
    try {
        const res = await fetch('/api/manual-attendance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                emp_id: String(cardNo),
                att_date: dateVal,
                status_override: 'Absent',
                note: 'ভুল প্রেজেন্ট বাতিল (ম্যানুয়াল অনুপস্থিত)'
            })
        });
        const data = await res.json();
        if (data.success) {
            await loadDailyAttendance(dateVal);
            if (typeof loadDashboard === 'function') loadDashboard(true);
            alert(`✅ ${data.message}`);
        } else {
            alert(`⚠️ ${data.message || 'সেভ করা যায়নি।'}`);
        }
    } catch (err) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

function onManualFridayCheckboxChange() {
    const isAbsent = (document.getElementById('man_status_override')?.value === 'Absent');
    const friChk = document.getElementById('man_is_friday');
    const isRange = document.getElementById('man_is_range')?.checked || false;
    const modeWrap = document.getElementById('man_friday_mode_wrap');
    if (modeWrap) {
        modeWrap.style.display = (!isAbsent && !isRange && friChk && friChk.checked) ? 'block' : 'none';
    }
}

function onManualDateChange() {
    const dVal = document.getElementById('man_date')?.value;
    const banner = document.getElementById('man_friday_banner');
    const friChk = document.getElementById('man_is_friday');
    const isRange = document.getElementById('man_is_range')?.checked || false;
    if (!dVal) return;
    const parts = dVal.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    const isFri = (dt.getDay() === 5); // Friday
    if (banner) banner.style.display = (!isRange && isFri) ? 'block' : 'none';
    if (friChk && !isRange) friChk.checked = isFri;
    onManualFridayCheckboxChange();
    const endEl = document.getElementById('man_end_date');
    if (isRange && endEl && (!endEl.value || endEl.value < dVal)) {
        endEl.value = dVal;
    }
    updateManualRangeSummary();
}

function onManualShiftChange() {
    const sh = document.getElementById('man_shift')?.value || 'Day';
    const inEl = document.getElementById('man_in_time');
    const outEl = document.getElementById('man_out_time');
    if (sh === 'Night') {
        if (inEl && inEl.value === '08:00') inEl.value = '20:00';
        if (outEl && outEl.value === '17:00') outEl.value = '04:00';
    } else {
        if (inEl && inEl.value === '20:00') inEl.value = '08:00';
        if (outEl && (outEl.value === '04:00' || outEl.value === '05:00')) outEl.value = '17:00';
    }
}

async function saveManualAttendance(e) {
    e.preventDefault();
    const mode = document.getElementById('man_mode')?.value || 'single';
    const att_date = document.getElementById('man_date')?.value || '';
    const is_range = document.getElementById('man_is_range')?.checked || false;
    const att_end_date = is_range ? (document.getElementById('man_end_date')?.value || att_date) : '';
    const shift_type = document.getElementById('man_shift')?.value || 'Day';
    const in_time = document.getElementById('man_in_time')?.value || '';
    const out_time = document.getElementById('man_out_time')?.value || '';
    const status_override = document.getElementById('man_status_override')?.value || 'Present';
    const is_friday_duty = (status_override === 'Absent') ? false : (document.getElementById('man_is_friday')?.checked || false);
    const friday_duty_mode = is_friday_duty ? (document.getElementById('man_friday_mode')?.value || 'general') : '';
    const ot_hours_override = (status_override === 'Absent') ? '0' : (document.getElementById('man_ot_override')?.value ?? '');
    const note = document.getElementById('man_note')?.value || '';

    if (is_range && att_end_date && att_end_date < att_date) {
        alert('⚠️ শেষ তারিখ শুরুর তারিখের আগে হতে পারবে না।');
        return;
    }

    const payload = { att_date, shift_type, in_time, out_time, is_friday_duty, friday_duty_mode, status_override, ot_hours_override, note };
    if (is_range && att_end_date) {
        payload.att_end_date = att_end_date;
        payload.skip_fridays = document.getElementById('man_skip_fridays')?.checked ?? true;
        payload.skip_holidays = document.getElementById('man_skip_holidays')?.checked ?? true;
        payload.skip_existing_punches = document.getElementById('man_skip_existing')?.checked ?? true;
    }
    if (mode === 'section') {
        payload.section = document.getElementById('man_section')?.value || '';
    } else {
        payload.emp_id = document.getElementById('man_emp_id')?.value || '';
    }

    try {
        const res = await fetch('/api/manual-attendance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
            closeManualAttModal();
            // Refresh whichever view is active so the saved manual entry appears immediately!
            if (currentTabIndex === 18 && typeof loadDashboard === 'function') {
                loadDashboard(true);
            } else if (currentTabIndex === 15) {
                const viewMonthly = document.getElementById('attSubMonthlyView');
                if (viewMonthly && viewMonthly.style.display !== 'none') {
                    await loadMonthlyAttendance();
                } else {
                    await loadDailyAttendance(att_date);
                }
            } else {
                await loadDailyAttendance(att_date);
            }
            const indivModal = document.getElementById('individualMonthlyAttModal');
            if (indivModal && indivModal.style.display !== 'none' && currentIndividualCard) {
                const savedMonth = _isoToMonthLabel(att_date) || currentIndividualMonth;
                await openIndividualMonthlyAttModal(currentIndividualCard, savedMonth);
            }
        } else {
            alert(`⚠️ ${data.message || 'সেভ করা যায়নি।'}`);
        }
    } catch (err) {
        console.error('Manual attendance save error:', err);
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function deleteManualAttendance() {
    const emp_id = document.getElementById('man_emp_id')?.value || '';
    const att_date = document.getElementById('man_date')?.value || '';
    if (!emp_id || !att_date) return;
    if (!confirm(`আইডি ${emp_id} এর ${att_date} তারিখের ম্যানুয়াল ইন/আউট মুছে ফেলবেন? (আগের বায়োমেট্রিক পাঞ্চ থাকলে তা আবার দেখাবে)`)) return;

    try {
        const res = await fetch('/api/manual-attendance', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emp_id, att_date })
        });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
            closeManualAttModal();
            await loadDailyAttendance(att_date);
        } else {
            alert(`⚠️ ${data.message}`);
        }
    } catch (err) {
        alert('❌ ডিলিট করতে সমস্যা হয়েছে।');
    }
}

async function transferCurrentEmployeeToMachine() {
    const formIdEl = document.getElementById('emp_id_en');
    const empId = (formIdEl && formIdEl.value.trim()) || (currentEmployee && currentEmployee.emp_id_en) || '';
    if (!empId) {
        alert('⚠️ আগে কর্মীর আইডি (ID) লিখে ফরমটি সংরক্ষণ (💾 সংরক্ষণ) করুন।');
        return;
    }
    if (!confirm(`কর্মী ID: ${empId} কে ZKTeco ফিঙ্গার মেশিনে ট্রান্সফার করবেন?\n(আগে ফরম সেভ করা না থাকলে আগে 💾 সংরক্ষণ বাটনে ক্লিক করে নিন)`)) return;

    try {
        const cardEl = document.getElementById('rfid_card_no');
        const payload = { emp_id: empId };
        if (cardEl && cardEl.value.trim()) {
            payload.card_no = cardEl.value.trim();
        }
        const res = await fetch('/api/zk-transfer-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
        } else {
            alert(`⚠️ ${data.message || 'ট্রান্সফার ব্যর্থ হয়েছে।'}`);
        }
    } catch (e) {
        alert('❌ মেশিনের সাথে যোগাযোগ করা যায়নি।');
    }
}

// =====================================================================
// RFID / PROXIMITY CARD MANAGEMENT & ZKTECO MACHINE SYNC
// =====================================================================
let zkCardsCache = [];
let zkCardsLiveChecked = false;

async function openZkCardModal(preselectEmpId) {
    const modal = document.getElementById('zkCardModal');
    if (!modal) return;
    modal.style.display = 'flex';
    const banner = document.getElementById('zkCardStatusBanner');
    if (banner) banner.innerText = '';

    const defaultId = preselectEmpId || (document.getElementById('emp_id_en')?.value || '').trim() || (currentEmployee && currentEmployee.emp_id_en) || '';
    await loadZkCardsList(false, defaultId);
}

function closeZkCardModal(e) {
    if (e && e.target && e.target.id !== 'zkCardModal') return;
    const modal = document.getElementById('zkCardModal');
    if (modal) modal.style.display = 'none';
}

async function loadZkCardsList(includeLive = false, preselectEmpId = '') {
    const tbody = document.getElementById('zkCardTableBody');
    const banner = document.getElementById('zkCardStatusBanner');
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" style="padding:18px; color:#0369a1; font-weight:600;">${includeLive ? '📡 মেশিন থেকে কার্ডের তথ্য পড়া হচ্ছে...' : '⏳ কর্মীদের কার্ড তালিকা লোড হচ্ছে...'}</td></tr>`;
    }
    try {
        const res = await fetch(`/api/zk-cards?live=${includeLive ? 1 : 0}`);
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Failed to load cards');
        zkCardsCache = data.employees || [];
        zkCardsLiveChecked = Boolean(data.live_checked && data.machine_online);

        const pill = document.getElementById('zkCardCountPill');
        if (pill) {
            pill.innerText = `কার্ড এন্ট্রি: ${toBnNum(data.cards_assigned || 0)} / ${toBnNum(data.total_employees || 0)} জন`;
        }

        if (includeLive && banner) {
            if (data.machine_online) {
                banner.style.color = '#15803d';
                banner.innerText = `✅ মেশিন (${data.device_ip}) অনলাইন — লাইভ কার্ড স্ট্যাটাস আপডেট হয়েছে।`;
            } else {
                banner.style.color = '#b45309';
                banner.innerText = `⚠️ মেশিন (${data.device_ip}) অফলাইন (${data.machine_error || 'সংযোগ পাওয়া যায়নি'}) — তবে সফটওয়্যারে কার্ড সেভ করলে অটো-কিউ হয়ে থাকবে।`;
            }
        }

        // Populate employee dropdown
        const sel = document.getElementById('zkCardEmpSelect');
        if (sel) {
            const prev = preselectEmpId || sel.value || '';
            sel.innerHTML = '<option value="">-- কর্মী নির্বাচন করুন --</option>' +
                zkCardsCache.map(e => {
                    const cardTag = e.rfid_card_no ? ` [💳 ${e.rfid_card_no}]` : '';
                    return `<option value="${e.emp_id}">${e.emp_id} — ${e.name} (${e.section})${cardTag}</option>`;
                }).join('');
            if (prev) {
                sel.value = String(prev);
                onZkCardEmpSelectChanged();
            }
        }

        renderZkCardTable();
    } catch (err) {
        console.error('loadZkCardsList error:', err);
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="6" style="padding:18px; color:#dc2626;">❌ তালিকা লোড করতে সমস্যা হয়েছে: ${err.message}</td></tr>`;
        }
    }
}

function onZkCardEmpSelectChanged() {
    const sel = document.getElementById('zkCardEmpSelect');
    const inp = document.getElementById('zkCardNoInput');
    if (!sel || !inp) return;
    const emp = zkCardsCache.find(x => String(x.emp_id) === String(sel.value));
    inp.value = emp ? (emp.rfid_card_no || '') : '';
    if (sel.value) {
        inp.focus();
        inp.select();
    }
}

function editZkCardRow(empId) {
    const sel = document.getElementById('zkCardEmpSelect');
    if (sel) {
        sel.value = String(empId);
        onZkCardEmpSelectChanged();
    }
}

function renderZkCardTable() {
    const tbody = document.getElementById('zkCardTableBody');
    if (!tbody) return;
    const q = (document.getElementById('zkCardSearchInput')?.value || '').trim().toLowerCase();
    const list = zkCardsCache.filter(e => {
        if (!q) return true;
        return `${e.emp_id} ${e.name} ${e.name_bn} ${e.section} ${e.rfid_card_no} ${e.machine_card_no || ''}`.toLowerCase().includes(q);
    });

    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6" style="padding:16px; color:#64748b;">কোনো কর্মী পাওয়া যায়নি।</td></tr>';
        return;
    }

    tbody.innerHTML = list.map((e, idx) => {
        const bg = idx % 2 === 1 ? 'background:#f8fafc;' : '';
        const cardBadge = e.rfid_card_no
            ? `<span style="background:#e0f2fe; color:#0369a1; font-weight:700; padding:3px 8px; border-radius:6px; font-family:monospace;">💳 ${e.rfid_card_no}</span>`
            : `<span style="color:#94a3b8; font-size:11px;">নেই</span>`;

        let statusHtml = '<span style="color:#64748b; font-size:11px;">—</span>';
        if (e.pending_sync) {
            statusHtml = '<span style="background:#fef3c7; color:#b45309; padding:2px 7px; border-radius:999px; font-size:11px; font-weight:700;">⏳ কিউতে আছে</span>';
        } else if (zkCardsLiveChecked) {
            const dbNum = e.rfid_card_no ? parseInt(e.rfid_card_no, 10) : 0;
            const mNum = e.machine_card_no ? parseInt(e.machine_card_no, 10) : 0;
            if (dbNum > 0 && dbNum === mNum) {
                statusHtml = '<span style="background:#dcfce7; color:#15803d; padding:2px 7px; border-radius:999px; font-size:11px; font-weight:700;">✅ মেশিনে সিঙ্কড</span>';
            } else if (mNum > 0 && dbNum !== mNum) {
                statusHtml = `<span style="background:#fef3c7; color:#b45309; padding:2px 7px; border-radius:999px; font-size:11px; font-weight:600;">মেশিনে: ${mNum}</span>`;
            } else if (dbNum > 0) {
                statusHtml = '<span style="background:#fee2e2; color:#b91c1c; padding:2px 7px; border-radius:999px; font-size:11px; font-weight:600;">পাঠানো বাকি</span>';
            } else if (e.in_machine) {
                statusHtml = '<span style="color:#64748b; font-size:11px;">ID আছে (কার্ড নেই)</span>';
            } else {
                statusHtml = '<span style="color:#94a3b8; font-size:11px;">মেশিনে নেই</span>';
            }
        }

        return `
            <tr style="${bg}">
                <td style="border-bottom:1px solid #e2e8f0; padding:6px; font-weight:700;">${e.emp_id}</td>
                <td style="border-bottom:1px solid #e2e8f0; padding:6px 8px; text-align:left;">
                    <div style="font-weight:600; color:#0f172a;">${e.name}</div>
                    <div style="font-size:10.5px; color:#64748b;">${e.designation}</div>
                </td>
                <td style="border-bottom:1px solid #e2e8f0; padding:6px; font-size:11.5px;">${e.section}</td>
                <td style="border-bottom:1px solid #e2e8f0; padding:6px 8px;">${cardBadge}</td>
                <td style="border-bottom:1px solid #e2e8f0; padding:6px 8px;">${statusHtml}</td>
                <td style="border-bottom:1px solid #e2e8f0; padding:6px 8px; white-space:nowrap;">
                    <button type="button" onclick="editZkCardRow('${e.emp_id}')" style="background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; border-radius:5px; padding:3px 8px; font-size:11px; font-weight:600; cursor:pointer; margin-right:4px;">✏️ এডিট</button>
                    ${e.rfid_card_no ? `<button type="button" onclick="quickPushSingleCard('${e.emp_id}')" style="background:#0f766e; color:white; border:none; border-radius:5px; padding:3px 8px; font-size:11px; font-weight:600; cursor:pointer;">📤 পাঠান</button>` : ''}
                </td>
            </tr>
        `;
    }).join('');
}

async function saveAndPushZkCard(e, pushNow = true) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const empId = (document.getElementById('zkCardEmpSelect')?.value || '').trim();
    const cardNo = (document.getElementById('zkCardNoInput')?.value || '').trim();
    const banner = document.getElementById('zkCardStatusBanner');
    const btn = document.getElementById('btnZkCardSavePush');

    if (!empId) {
        alert('⚠️ আগে কর্মী নির্বাচন করুন।');
        return;
    }

    if (banner) {
        banner.style.color = '#0369a1';
        banner.innerText = pushNow ? '⏳ কার্ড সেভ করে ZKTeco মেশিনে পাঠানো হচ্ছে...' : '⏳ কার্ড সফটওয়্যারে সেভ হচ্ছে...';
    }
    if (btn) btn.disabled = true;

    try {
        const res = await fetch('/api/zk-cards/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emp_id: empId, card_no: cardNo, push_to_machine: pushNow })
        });
        const data = await res.json();
        if (data.success) {
            if (banner) {
                banner.style.color = data.queued ? '#b45309' : '#15803d';
                banner.innerText = (data.queued ? '⏳ ' : '✅ ') + data.message;
            }
            // Keep #rfid_card_no & allEmployees cache in sync
            if (currentEmployee && String(currentEmployee.emp_id_en) === String(empId)) {
                currentEmployee.rfid_card_no = data.card_no || '';
                const formCardEl = document.getElementById('rfid_card_no');
                if (formCardEl) formCardEl.value = data.card_no || '';
            }
            const cachedEmp = (allEmployees || []).find(x => String(x.emp_id_en) === String(empId));
            if (cachedEmp) cachedEmp.rfid_card_no = data.card_no || '';

            await loadZkCardsList(false, empId);
        } else {
            if (banner) {
                banner.style.color = '#dc2626';
                banner.innerText = '⚠️ ' + (data.message || 'সেভ করা যায়নি।');
            }
            alert('⚠️ ' + (data.message || 'সেভ করা যায়নি।'));
        }
    } catch (err) {
        if (banner) {
            banner.style.color = '#dc2626';
            banner.innerText = '❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।';
        }
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function quickPushSingleCard(empId) {
    const emp = zkCardsCache.find(x => String(x.emp_id) === String(empId));
    if (!emp || !emp.rfid_card_no) return;
    const banner = document.getElementById('zkCardStatusBanner');
    if (banner) {
        banner.style.color = '#0369a1';
        banner.innerText = `⏳ কর্মী ID ${empId}-এর কার্ড (${emp.rfid_card_no}) মেশিনে পাঠানো হচ্ছে...`;
    }
    try {
        const res = await fetch('/api/zk-cards/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emp_id: empId, card_no: emp.rfid_card_no, push_to_machine: true })
        });
        const data = await res.json();
        if (banner) {
            banner.style.color = data.success ? (data.queued ? '#b45309' : '#15803d') : '#dc2626';
            banner.innerText = (data.success ? (data.queued ? '⏳ ' : '✅ ') : '⚠️ ') + (data.message || '');
        }
        await loadZkCardsList(false, empId);
    } catch (err) {
        if (banner) {
            banner.style.color = '#dc2626';
            banner.innerText = '❌ মেশিনে পাঠাতে সমস্যা হয়েছে।';
        }
    }
}

async function pushAllCardsToMachine() {
    const assignedCnt = zkCardsCache.filter(x => x.rfid_card_no).length;
    if (!assignedCnt) {
        alert('⚠️ সফটওয়্যারে এখনো কোনো কর্মীর কার্ড এন্ট্রি করা হয়নি। আগে কার্ড নম্বর সেভ করুন।');
        return;
    }
    if (!confirm(`মোট ${assignedCnt} জন কর্মীর এন্ট্রিকৃত RFID কার্ড একসাথে ZKTeco মেশিনে পাঠাবেন?\n(আগের ফিঙ্গারপ্রিন্ট সম্পূর্ণ নিরাপদ থাকবে)`)) return;

    const banner = document.getElementById('zkCardStatusBanner');
    if (banner) {
        banner.style.color = '#0369a1';
        banner.innerText = `⏳ ${assignedCnt}টি কার্ড একসাথে মেশিনে পাঠানো হচ্ছে... অনুগ্রহ করে অপেক্ষা করুন।`;
    }
    try {
        const res = await fetch('/api/zk-transfer-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sync_all_cards: true })
        });
        const data = await res.json();
        if (banner) {
            banner.style.color = data.success ? (data.queued ? '#b45309' : '#15803d') : '#dc2626';
            banner.innerText = (data.success ? '✅ ' : '⚠️ ') + (data.message || '');
        }
        alert((data.success ? '✅ ' : '⚠️ ') + (data.message || ''));
        await loadZkCardsList(false);
    } catch (err) {
        alert('❌ মেশিনের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function importCardsFromMachine() {
    if (!confirm('ZKTeco মেশিনে আগে থেকে যে কর্মীদের কার্ড এনরোল করা আছে, সেগুলো সফটওয়্যারে ইম্পোর্ট করবেন?')) return;
    const banner = document.getElementById('zkCardStatusBanner');
    if (banner) {
        banner.style.color = '#0369a1';
        banner.innerText = '⏳ মেশিন থেকে কার্ড তালিকা ইম্পোর্ট করা হচ্ছে...';
    }
    try {
        const res = await fetch('/api/zk-cards/import-from-machine', { method: 'POST' });
        const data = await res.json();
        if (banner) {
            banner.style.color = data.success ? '#15803d' : '#dc2626';
            banner.innerText = (data.success ? '✅ ' : '⚠️ ') + (data.message || '');
        }
        alert((data.success ? '✅ ' : '⚠️ ') + (data.message || ''));
        await loadZkCardsList(true);
    } catch (err) {
        alert('❌ মেশিনের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function transferAllMissingUsersToMachine() {
    if (!confirm('ডাটাবেজের যে সকল নতুন কর্মীর ID এখনো ZKTeco ফিঙ্গার মেশিনে নেই, তাদের সবার ID ও নাম মেশিনে ট্রান্সফার করবেন?\n(আগের কর্মীদের ফিঙ্গারপ্রিন্ট সম্পূর্ণ নিরাপদ থাকবে)')) return;
    const noticeBox = document.getElementById('zkSyncNotice');
    if (noticeBox) {
        noticeBox.innerHTML = `<div>⏳ <strong>নতুন কর্মীদের ID ZKTeco মেশিনে ট্রান্সফার করা হচ্ছে... অনুগ্রহ করে অপেক্ষা করুন।</strong></div>`;
    }
    try {
        const res = await fetch('/api/zk-transfer-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ all_missing: true })
        });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
        } else {
            alert(`⚠️ ${data.message || 'ট্রান্সফার ব্যর্থ হয়েছে।'}`);
        }
        await loadDailyAttendance();
    } catch (e) {
        alert('❌ মেশিনের সাথে যোগাযোগ করা যায়নি।');
        await loadDailyAttendance();
    }
}

function exportDailyAttendanceToExcel() {
    if (!currentDailyAttRecords || currentDailyAttRecords.length === 0) {
        alert('ডাউনলোড করার মতো কোনো হাজিরা ডাটা পাওয়া যায়নি!');
        return;
    }

    const dateVal = document.getElementById('dailyAttDateInput') ? document.getElementById('dailyAttDateInput').value : 'Today';
    let csv = "data:text/csv;charset=utf-8,\uFEFF";
    csv += "SL,Card No,Name,Designation,Section,Shift,In Time,Out Time,Work Duration,OT Hours,Punches,Status\n";

    currentDailyAttRecords.forEach((r, idx) => {
        const row = [
            idx + 1,
            `"${r.card_no}"`,
            `"${r.name}"`,
            `"${r.designation}"`,
            `"${r.section}"`,
            `"${r.shift_name || (r.shift_type === 'Day' ? 'Day Shift' : r.shift_type === 'Night' ? 'Night Shift' : '-')}"`,
            `"${r.in_time}"`,
            `"${r.out_time}"`,
            `"${r.duration}"`,
            `"${r.ot_hours || 0} hrs"`,
            r.punch_count,
            `"${r.status}"`
        ];
        csv += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csv);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Daily_Attendance_${dateVal}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ---------------------------------------------------------------------
// 14. INITIALIZATION ON PAGE LOAD
// ---------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', async () => {
    await fetchFactorySettings();
    renderAppraisalTable();
    await fetchEmployees();
    loadDashboard();
    fetchPayrollData('September 2026');

    const form = document.getElementById('masterForm');
    if (form) {
        form.addEventListener('input', () => {
            updateAllDocumentsFromForm();
        });
    }
});



// ---------------------------------------------------------------------
// 15. MONTHLY ATTENDANCE MATRIX & INDIVIDUAL LOGS & PAYROLL SYNC
// ---------------------------------------------------------------------

function _getCurrentBdMonthLabel() {
    const dt = new Date(Date.now() + 6 * 3600 * 1000);
    return dt.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function _isoToMonthLabel(isoStr) {
    if (!isoStr) return '';
    const parts = String(isoStr).split('-');
    if (parts.length !== 3) return '';
    const dt = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    if (isNaN(dt.getTime())) return '';
    return dt.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

let currentMonthlyAttRecords = [];
let currentMonthlyAttMonth = _getCurrentBdMonthLabel();
let currentIndividualCard = null;
let currentIndividualMonth = _getCurrentBdMonthLabel();
let currentIndividualData = null;

function getActiveMonthForAction(monthParam) {
    if (monthParam && String(monthParam).trim() && String(monthParam).trim() !== 'undefined') {
        return String(monthParam).trim();
    }
    // 1. If currently on Tab 14 (Salary Sheet)
    if (currentTabIndex === 14) {
        const pSel = document.getElementById('payrollMonthSelect');
        if (pSel && pSel.value) return pSel.value;
    }
    // 2. If on Tab 15 (Attendance) — respect whichever sub-tab is actually visible!
    if (currentTabIndex === 15) {
        const viewDaily = document.getElementById('attSubDailyView');
        const viewMonthly = document.getElementById('attSubMonthlyView');
        const viewOT = document.getElementById('attSubOTView');
        if (viewOT && viewOT.style.display !== 'none') {
            const otSel = document.getElementById('otSubMonthSelect');
            if (otSel && otSel.value) return otSel.value;
        }
        if (viewMonthly && viewMonthly.style.display !== 'none') {
            const mSel = document.getElementById('monthlyAttMonthSelect');
            if (mSel && mSel.value) return mSel.value;
        }
        if (!viewDaily || viewDaily.style.display !== 'none') {
            const dInput = document.getElementById('dailyAttDateInput');
            const derived = _isoToMonthLabel(dInput && dInput.value);
            if (derived) return derived;
        }
        const mSel = document.getElementById('monthlyAttMonthSelect');
        if (mSel && mSel.value) return mSel.value;
    }
    return currentMonthlyAttMonth || _getCurrentBdMonthLabel();
}

function switchAttSubTab(tabName) {
    const btnDaily = document.getElementById('btnAttSubDaily');
    const btnMonthly = document.getElementById('btnAttSubMonthly');
    const btnOT = document.getElementById('btnAttSubOT');
    const viewDaily = document.getElementById('attSubDailyView');
    const viewMonthly = document.getElementById('attSubMonthlyView');
    const viewOT = document.getElementById('attSubOTView');

    const setInactive = (btn) => {
        if (!btn) return;
        btn.style.background = '#f1f5f9';
        btn.style.color = '#1e293b';
        btn.style.border = '1px solid #cbd5e1';
    };
    const setActive = (btn, bg) => {
        if (!btn) return;
        btn.style.background = bg || '#16a34a';
        btn.style.color = 'white';
        btn.style.border = 'none';
    };

    setInactive(btnDaily);
    setInactive(btnMonthly);
    setInactive(btnOT);
    if (viewDaily) viewDaily.style.display = 'none';
    if (viewMonthly) viewMonthly.style.display = 'none';
    if (viewOT) viewOT.style.display = 'none';

    if (tabName === 'monthly') {
        setActive(btnMonthly, '#16a34a');
        if (viewMonthly) viewMonthly.style.display = 'block';
        loadMonthlyAttendance();
    } else if (tabName === 'ot') {
        setActive(btnOT, '#ea580c');
        if (viewOT) viewOT.style.display = 'block';
        loadMonthlyOtSubtotal();
    } else {
        setActive(btnDaily, '#16a34a');
        if (viewDaily) viewDaily.style.display = 'block';
        loadDailyAttendance();
    }
}

async function loadMonthlyAttendance(targetMonth) {
    const sel = document.getElementById('monthlyAttMonthSelect');
    let m = targetMonth || (sel ? sel.value : '') || currentMonthlyAttMonth || 'October 2026';
    currentMonthlyAttMonth = m;

    const tbody = document.getElementById('monthlyAttTableBody');
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="14" style="padding:25px; color:#2563eb; font-size:13px; text-align:center;">⏳ ZKTime.Net ডাটাবেজ থেকে ${m} মাসের সম্পূর্ণ হাজিরা ও ওভারটাইম ডাটা প্রসেস করা হচ্ছে...</td></tr>`;
    }

    try {
        const res = await fetch(`/api/monthly-attendance?month=${encodeURIComponent(m)}`);
        const data = await res.json();

        if (data.success) {
            currentMonthlyAttRecords = data.records || [];
            currentMonthlyAttMonth = data.month || m;

            // Update title
            const titleEl = document.getElementById('monthlyAttTitle');
            if (titleEl) titleEl.innerText = data.month.toUpperCase();

            // Populate month selector if needed
            if (sel && data.available_months && data.available_months.length > 0) {
                let opts = '';
                data.available_months.forEach(am => {
                    opts += `<option value="${am}" ${am === data.month ? 'selected' : ''}>${am}</option>`;
                });
                sel.innerHTML = opts;
            }

            // Update Summary Counters
            const s = data.summary || {};
            const elTot = document.getElementById('monthlyStatTotalWorkers');
            const elPres = document.getElementById('monthlyStatPresentDays');
            const elAbs = document.getElementById('monthlyStatAbsentDays');
            const elHol = document.getElementById('monthlyStatHolidays');
            const elOT = document.getElementById('monthlyStatOTHours');

            if (elTot) elTot.innerText = `${s.total_workers || 0} জন`;
            if (elPres) elPres.innerText = `${s.total_present_days || 0} দিন`;
            if (elAbs) elAbs.innerText = `${s.total_absent_days || 0} দিন`;
            if (elHol) elHol.innerText = `${s.total_holiday_days || 0} দিন`;
            if (elOT) elOT.innerText = `${s.total_ot_hours || 0} ঘণ্টা`;

            populateMonthlySectionFilter(currentMonthlyAttRecords);
            renderMonthlyAttendanceTable(currentMonthlyAttRecords);
        } else {
            if (tbody) tbody.innerHTML = `<tr><td colspan="14" style="padding:25px; color:#dc2626; font-size:13px; text-align:center;">❌ ডাটা লোড করতে সমস্যা হয়েছেঃ ${data.error || ''}</td></tr>`;
        }
    } catch (e) {
        console.error('Error loading monthly attendance:', e);
        if (tbody) tbody.innerHTML = `<tr><td colspan="14" style="padding:25px; color:#dc2626; font-size:13px; text-align:center;">❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।</td></tr>`;
    }
}

function populateMonthlySectionFilter(records) {
    const sel = document.getElementById('monthlyAttSectionFilter');
    if (!sel) return;
    const curVal = sel.value;
    const secs = new Set();
    records.forEach(r => {
        if (r.section) secs.add(r.section.trim());
    });
    let html = '<option value="">সকল সেকশন (All)</option>';
    Array.from(secs).sort().forEach(sec => {
        html += `<option value="${sec}">${sec}</option>`;
    });
    sel.innerHTML = html;
    if (curVal) sel.value = curVal;
}

function filterMonthlyAttendanceTable() {
    const searchVal = (document.getElementById('monthlyAttSearch') ? document.getElementById('monthlyAttSearch').value : '').toLowerCase().trim();
    const secVal = (document.getElementById('monthlyAttSectionFilter') ? document.getElementById('monthlyAttSectionFilter').value : '').trim();

    if (!currentMonthlyAttRecords) return;

    const filtered = currentMonthlyAttRecords.filter(r => {
        const cardMatch = r.card_no && String(r.card_no).toLowerCase().includes(searchVal);
        const nameMatch = r.name && String(r.name).toLowerCase().includes(searchVal);
        const desigMatch = r.designation && String(r.designation).toLowerCase().includes(searchVal);
        const secMatch = r.section && String(r.section).toLowerCase().includes(searchVal);

        const matchSearch = !searchVal || cardMatch || nameMatch || desigMatch || secMatch;
        const matchSection = !secVal || (r.section && r.section.trim() === secVal);

        return matchSearch && matchSection;
    });

    renderMonthlyAttendanceTable(filtered);
}

function resetMonthlyAttFilter() {
    const sInput = document.getElementById('monthlyAttSearch');
    const secSel = document.getElementById('monthlyAttSectionFilter');
    if (sInput) sInput.value = '';
    if (secSel) secSel.value = '';
    renderMonthlyAttendanceTable(currentMonthlyAttRecords);
}

function renderMonthlyAttendanceTable(records) {
    const tbody = document.getElementById('monthlyAttTableBody');
    const tfoot = document.getElementById('monthlyAttTableFoot');
    if (!tbody) return;

    if (!records || records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" style="padding:25px; color:#64748b; font-size:13px; text-align:center;">কোনো কর্মীর মাসিক হাজিরা রেকর্ড পাওয়া যায়নি।</td></tr>`;
        if (tfoot) tfoot.innerHTML = '';
        return;
    }

    let sumP = 0, sumLate = 0, sumH = 0, sumL = 0, sumA = 0, sumDay = 0, sumNight = 0, sumOT = 0;
    let rowsHtml = '';
    records.forEach((r, idx) => {
        sumP += Number(r.present_days || 0);
        sumLate += Number(r.late_days || 0);
        sumH += Number(r.holiday_days || 0);
        sumL += Number(r.leave_days || 0);
        sumA += Number(r.absent_days || 0);
        sumDay += Number(r.day_shifts || 0);
        sumNight += Number(r.night_shifts || 0);
        sumOT += Number(r.ot_hours || 0);
        rowsHtml += `
            <tr style="border-bottom:1px solid #cbd5e1; ${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
                <td style="border:1px solid #cbd5e1; padding:5px 3px;">${idx + 1}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:bold; color:#0f172a;">${r.card_no}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:left; font-weight:500;">
                    <a href="javascript:void(0)" onclick="openIndividualMonthlyAttModal('${r.card_no}', '${currentMonthlyAttMonth}')" style="color:#1d4ed8; text-decoration:none; font-weight:bold;" title="১-ক্লিকে এই কর্মীর পুরো মাসের দিনভিত্তিক লগ দেখুন">
                        ${r.name} 👁️
                    </a>
                </td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px;">${r.designation}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 6px; font-size:11px;">${r.section}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:600;">${r.num_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:bold; color:#15803d; background:#f0fdf4;">${r.present_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; color:#b45309;">${r.late_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; color:#a16207;">${r.holiday_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; ${r.leave_days > 0 ? 'color:#0284c7; font-weight:bold; background:#f0f9ff;' : 'color:#64748b;'}">${r.leave_days || 0}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; ${r.absent_days > 0 ? 'color:#b91c1c; font-weight:bold; background:#fef2f2;' : 'color:#64748b;'}">${r.absent_days}</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; color:#854d0e;">${r.day_shifts} দিন</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; color:#6d28d9;">${r.night_shifts} দিন</td>
                <td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:bold; color:#c2410c;">${r.ot_hours > 0 ? `⚡ ${r.ot_hours}` : '০'}</td>
                <td class="no-print" style="border:1px solid #cbd5e1; padding:4px 6px; white-space:nowrap;">
                    <button type="button" class="btn btn-sm" style="background:#0284c7; color:white; border:none; padding:4px 8px; border-radius:4px; font-size:11.5px; font-weight:bold; cursor:pointer;" onclick="openIndividualMonthlyAttModal('${r.card_no}', '${currentMonthlyAttMonth}')" title="১-ক্লিকে বিস্তারিত দিনভিত্তিক হাজিরা দেখুন">
                        👁️ বিস্তারিত
                    </button>
                    <button type="button" class="btn btn-sm" style="background:#16a34a; color:white; border:none; padding:4px 8px; border-radius:4px; font-size:11.5px; font-weight:bold; margin-left:4px; cursor:pointer;" onclick="syncIndividualPayrollFromAtt('${r.card_no}', '${currentMonthlyAttMonth}')" title="এই কর্মীর হাজিরা সরাসরি সেলারি শিটে ইনপুট করুন">
                        ⚡ সেলারি ইনপুট
                    </button>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = rowsHtml;

    if (tfoot) {
        tfoot.innerHTML = `
            <tr style="background:#e2e8f0; font-weight:bold; border-top:2px solid #64748b;">
                <td colspan="6" style="border:1px solid #94a3b8; padding:7px 8px; text-align:right;">সাবটোটাল / সর্বমোট (${records.length} জন):</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#15803d;">${sumP}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#b45309;">${sumLate}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#a16207;">${sumH}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#0284c7;">${sumL}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#b91c1c;">${sumA}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#854d0e;">${sumDay}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#6d28d9;">${sumNight}</td>
                <td style="border:1px solid #94a3b8; padding:6px 4px; color:#c2410c; background:#ffedd5; font-size:12.5px;">⚡ ${Number(sumOT.toFixed(1))} ঘণ্টা</td>
                <td class="no-print" style="border:1px solid #94a3b8; padding:6px 4px;">-</td>
            </tr>
        `;
    }
}

function exportMonthlyAttendanceToExcel() {
    if (!currentMonthlyAttRecords || currentMonthlyAttRecords.length === 0) {
        alert('ডাউনলোড করার মতো কোনো মাসিক হাজিরা ডাটা পাওয়া যায়নি!');
        return;
    }

    let csv = "data:text/csv;charset=utf-8,\uFEFF";
    csv += "SL,Card No,Name,Designation,Section,Total Days,Present,Late,Holiday,Leave,Absent,Day Shifts,Night Shifts,OT Hours\n";

    currentMonthlyAttRecords.forEach((r, idx) => {
        const row = [
            idx + 1,
            `"${r.card_no}"`,
            `"${r.name}"`,
            `"${r.designation}"`,
            `"${r.section}"`,
            r.num_days,
            r.present_days,
            r.late_days,
            r.holiday_days,
            r.leave_days || 0,
            r.absent_days,
            r.day_shifts,
            r.night_shifts,
            r.ot_hours
        ];
        csv += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csv);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Monthly_Attendance_${currentMonthlyAttMonth.replace(' ', '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function printMonthlyAttendance() {
    window.print();
}

// ---------------------------------------------------------------------
// 16. INDIVIDUAL 1-CLICK MONTHLY ATTENDANCE MODAL
// ---------------------------------------------------------------------

async function openIndividualMonthlyAttModal(cardNo, month) {
    if (!cardNo) return;
    currentIndividualCard = String(cardNo).trim();
    const m = getActiveMonthForAction(month);
    currentIndividualMonth = m;

    const modal = document.getElementById('individualMonthlyAttModal');
    if (modal) {
        modal.style.display = 'flex';
    }

    const tbody = document.getElementById('indivModalTableBody');
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="8" style="padding:25px; color:#2563eb; font-size:13px; text-align:center;">⏳ কর্মী কার্ড #${currentIndividualCard} এর ${m} মাসের সম্পূর্ণ হাজিরা ও পাঞ্চ ডাটা লোড করা হচ্ছে...</td></tr>`;
    }

    try {
        const res = await fetch(`/api/monthly-attendance?month=${encodeURIComponent(m)}&emp_id=${encodeURIComponent(currentIndividualCard)}`);
        const data = await res.json();

        if (data.success) {
            currentIndividualData = data;
            renderIndividualAttendanceModal(data);
        } else {
            if (tbody) tbody.innerHTML = `<tr><td colspan="8" style="padding:25px; color:#dc2626; font-size:13px; text-align:center;">❌ তথ্য পাওয়া যায়নিঃ ${data.error || ''}</td></tr>`;
        }
    } catch (e) {
        console.error('Error loading individual attendance:', e);
        if (tbody) tbody.innerHTML = `<tr><td colspan="8" style="padding:25px; color:#dc2626; font-size:13px; text-align:center;">❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।</td></tr>`;
    }
}

function renderIndividualAttendanceModal(data) {
    const emp = data.employee || {};
    const st = data.stats || {};
    const dayLogs = data.day_logs || [];

    // Header info
    const elName = document.getElementById('indivModalName');
    const elCard = document.getElementById('indivModalCard');
    const elDesig = document.getElementById('indivModalDesig');
    const elSec = document.getElementById('indivModalSec');
    const elSal = document.getElementById('indivModalSalary');
    const elAvatar = document.getElementById('indivModalAvatar');

    if (elName) elName.innerText = emp.name || '-';
    if (elCard) elCard.innerText = emp.card_no || '-';
    if (elDesig) elDesig.innerText = emp.designation || '-';
    if (elSec) elSec.innerText = emp.section || '-';
    if (elSal) elSal.innerText = Number(emp.gross || 0).toLocaleString();
    if (elAvatar) elAvatar.src = emp.photo || '/static/img/default_logo.png';

    // Month Selector in Modal
    const sel = document.getElementById('indivModalMonthSelect');
    if (sel && data.available_months) {
        let opts = '';
        data.available_months.forEach(am => {
            opts += `<option value="${am}" ${am === data.month ? 'selected' : ''}>${am}</option>`;
        });
        sel.innerHTML = opts;
    }

    // Stats Grid
    const elMDays = document.getElementById('indivStatMonthDays');
    const elPres = document.getElementById('indivStatPresentDays');
    const elAbs = document.getElementById('indivStatAbsentDays');
    const elLeave = document.getElementById('indivStatLeaveDays');
    const elHol = document.getElementById('indivStatHolidays');
    const elLate = document.getElementById('indivStatLateDays');
    const elShifts = document.getElementById('indivStatShifts');
    const elOT = document.getElementById('indivStatOTHours');

    if (elMDays) elMDays.innerText = `${st.num_days || 30} দিন`;
    if (elPres) elPres.innerText = `${st.present_days || 0} দিন`;
    if (elAbs) elAbs.innerText = `${st.absent_days || 0} দিন`;
    if (elLeave) elLeave.innerText = `${st.leave_days || 0} দিন`;
    if (elHol) elHol.innerText = `${st.holiday_days || 0} দিন`;
    if (elLate) elLate.innerText = `${st.late_days || 0} দিন`;
    if (elShifts) elShifts.innerText = `☀️ ${st.day_shifts || 0} / 🌙 ${st.night_shifts || 0}`;
    if (elOT) elOT.innerText = `${st.total_ot_hours || 0} ঘণ্টা`;

    // Day-by-Day Table
    const tbody = document.getElementById('indivModalTableBody');
    if (!tbody) return;

    if (!dayLogs || dayLogs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="padding:25px; color:#64748b; font-size:13px; text-align:center;">এই মাসে কোনো দিনভিত্তিক লগ পাওয়া যায়নি।</td></tr>`;
        return;
    }

    let rowsHtml = '';
    dayLogs.forEach((d, idx) => {
        let statusBadge = '';
        if (d.status === 'Present') {
            statusBadge = `<span style="background:#dcfce7; color:#15803d; padding:2px 8px; border-radius:10px; font-weight:600; font-size:11px;">✅ উপস্থিত</span>`;
        } else if (d.status === 'Late') {
            statusBadge = `<span style="background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:10px; font-weight:600; font-size:11px;">⏰ বিলম্ব</span>`;
        } else if (d.status === 'NightPending') {
            statusBadge = `<span style="background:#f5f3ff; color:#6d28d9; border:1px solid #ddd6fe; padding:2px 8px; border-radius:10px; font-weight:700; font-size:11px;">🌙 ${d.status_bn || 'নাইট শিফট (রাত ৮টায়)'}</span>`;
        } else if (d.status === 'Future') {
            statusBadge = `<span style="background:#f1f5f9; color:#64748b; padding:2px 8px; border-radius:10px; font-weight:600; font-size:11px;">📅 ভবিষ্যৎ</span>`;
        } else if (d.status === 'Holiday') {
            statusBadge = `<span style="background:#f3e8ff; color:#6d28d9; border:1px solid #d8b4fe; padding:2px 8px; border-radius:10px; font-weight:700; font-size:11px;">🎉 ${d.status_bn || 'হলিডে'}</span>`;
        } else if (d.status === 'Weekend') {
            statusBadge = `<span style="background:#fefce8; color:#a16207; padding:2px 8px; border-radius:10px; font-weight:600; font-size:11px;">🏖️ ছুটি</span>`;
        } else if (d.status === 'Leave') {
            statusBadge = `<span style="background:#e0f2fe; color:#0284c7; padding:2px 8px; border-radius:10px; font-weight:600; font-size:11px;">📝 ${d.status_bn || 'ছুটি'}</span>`;
        } else {
            statusBadge = `<span style="background:#fee2e2; color:#b91c1c; padding:2px 8px; border-radius:10px; font-weight:600; font-size:11px;">❌ অনুপস্থিত</span>`;
        }

        let shiftBadge = '-';
        if (d.shift_type === 'Day') {
            shiftBadge = `<span style="background:#fefce8; color:#854d0e; padding:2px 6px; border-radius:10px; font-size:11px; font-weight:600; border:1px solid #fef08a;">☀️ ডে শিফট</span>`;
        } else if (d.shift_type === 'Night') {
            shiftBadge = `<span style="background:#f5f3ff; color:#6d28d9; padding:2px 6px; border-radius:10px; font-size:11px; font-weight:600; border:1px solid #ddd6fe;">🌙 নাইট শিফট</span>`;
        } else if (d.status === 'Holiday') {
            shiftBadge = `<span style="background:#f3e8ff; color:#6d28d9; padding:2px 6px; border-radius:10px; font-size:11px; font-weight:700; border:1px solid #d8b4fe;">${d.shift_badge || '🎉 হলিডে'}</span>`;
        } else if (d.status === 'Weekend') {
            shiftBadge = `<span style="color:#a16207; font-size:11px;">সাপ্তাহিক ছুটি</span>`;
        } else if (d.status === 'Leave') {
            shiftBadge = `<span style="background:#e0f2fe; color:#0284c7; padding:2px 6px; border-radius:10px; font-size:11px; font-weight:600; border:1px solid #bae6fd;">📝 অনুমোদিত ছুটি</span>`;
        }

        let otDisplay = `<span style="color:#94a3b8; font-size:11px;">০</span>`;
        if (d.ot_hours && d.ot_hours > 0) {
            otDisplay = `<span style="background:#fff7ed; color:#c2410c; padding:2px 6px; border-radius:4px; font-weight:bold; font-size:11.5px; border:1px solid #ffedd5;">⚡ ${d.ot_hours} ঘণ্টা</span>`;
        }

        const isFri = d.is_friday;
        const isHol = d.is_holiday || d.status === 'Holiday';
        const rowBg = isHol ? 'background:#faf5ff;' : (isFri ? 'background:#fffbeb;' : (idx % 2 === 1 ? 'background:#f8fafc;' : ''));

        rowsHtml += `
            <tr style="border-bottom:1px solid #cbd5e1; ${rowBg}">
                <td style="border:1px solid #cbd5e1; padding:4px 3px; font-weight:600;">${d.date}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px; font-size:11px; ${isFri ? 'color:#b45309; font-weight:bold;' : ''}">${d.weekday}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px;">${shiftBadge}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px; font-weight:600; color:${d.in_time && d.in_time !== '-' && d.in_time !== '—' ? '#047857' : '#94a3b8'}; white-space:nowrap;">${d.in_time}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px; font-weight:600; color:${d.out_time && d.out_time !== '-' && d.out_time !== '—' ? '#1d4ed8' : '#94a3b8'}; white-space:nowrap;">${d.out_time}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px; font-size:11px;">${d.duration}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px;">${otDisplay}</td>
                <td style="border:1px solid #cbd5e1; padding:4px 4px;">${statusBadge}</td>
            </tr>
        `;
    });

    tbody.innerHTML = rowsHtml;

    const indivFoot = document.getElementById('indivModalTableFoot');
    if (indivFoot) {
        const otHrs = Number(st.total_ot_hours || 0);
        const otRate = Number(st.ot_rate || 0);
        const otAmt = Number(st.ot_amount || 0);
        const otDays = dayLogs.filter(x => Number(x.ot_hours || 0) > 0).length;
        const rateInfo = st.is_ot_exempt
            ? 'OT প্রযোজ্য নয় (স্টাফ/অফিস)'
            : `OT রেট: ৳ ${otRate.toFixed(2)}/ঘণ্টা | মোট ওটি টাকা: ৳ ${Math.round(otAmt).toLocaleString()}`;
        indivFoot.innerHTML = `
            <tr style="background:#ffedd5; border-top:2px solid #ea580c; font-weight:bold;">
                <td colspan="6" style="border:1px solid #cbd5e1; padding:8px 10px; text-align:right; color:#7c2d12;">
                    মাসিক ওটি সাবটোটাল (${data.month || ''} — মোট ${otDays} দিন ওটি | ${rateInfo}):
                </td>
                <td style="border:1px solid #cbd5e1; padding:8px 6px; color:#c2410c; font-size:13px; white-space:nowrap;">
                    ⚡ ${otHrs} ঘণ্টা
                </td>
                <td style="border:1px solid #cbd5e1; padding:8px 6px; color:#92400e; font-size:12.5px; white-space:nowrap;">
                    ৳ ${Math.round(otAmt).toLocaleString()}
                </td>
            </tr>
        `;
    }
}

function closeIndividualMonthlyAttModal(e) {
    if (!e || e.target.id === 'individualMonthlyAttModal' || e.target.classList.contains('btn-close')) {
        const modal = document.getElementById('individualMonthlyAttModal');
        if (modal) modal.style.display = 'none';
    }
}

function onIndivMonthSelectChanged() {
    const sel = document.getElementById('indivModalMonthSelect');
    if (sel && sel.value && currentIndividualCard) {
        currentIndividualMonth = sel.value;
        openIndividualMonthlyAttModal(currentIndividualCard, sel.value);
    }
}

async function syncCurrentIndivToPayroll() {
    if (!currentIndividualCard) return;
    await syncIndividualPayrollFromAtt(currentIndividualCard, currentIndividualMonth);
}

async function syncIndividualPayrollFromAtt(cardNo, month) {
    if (!cardNo) return;
    const m = getActiveMonthForAction(month);
    
    if (!confirm(`আপনি কি কর্মী #${cardNo} এর ${m} মাসের বায়োমেট্রিক হাজিরা ও ওভারটাইম ডাটা সরাসরি স্যালারি শিটে ইনপুট করতে চান?`)) {
        return;
    }

    try {
        const res = await fetch('/api/payroll/sync-from-attendance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ month: m, emp_id: String(cardNo).trim() })
        });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
            // If salary tab is active or loaded, refresh payroll table
            fetchPayrollData(m);
        } else {
            alert(`❌ সিঙ্ক ব্যর্থ হয়েছেঃ ${data.error || data.message || ''}`);
        }
    } catch (e) {
        console.error('Error syncing individual payroll:', e);
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function syncPayrollFromAttendance() {
    const m = getActiveMonthForAction();

    if (!confirm(`আপনি কি ${m} মাসের সকল কর্মীর বায়োমেট্রিক হাজিরা ও ওভারটাইম ডাটা সরাসরি স্যালারি শিটে সিঙ্ক / ইনপুট করতে চান?`)) {
        return;
    }

    try {
        const res = await fetch('/api/payroll/sync-from-attendance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ month: m })
        });
        const data = await res.json();
        if (data.success) {
            alert(`✅ ${data.message}`);
            fetchPayrollData(m);
            const viewMonthly = document.getElementById('attSubMonthlyView');
            if (viewMonthly && viewMonthly.style.display !== 'none') {
                loadMonthlyAttendance(m);
            }
        } else {
            alert(`❌ সিঙ্ক ব্যর্থ হয়েছেঃ ${data.error || ''}`);
        }
    } catch (e) {
        console.error('Error syncing all payroll:', e);
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function quickPrintIndividualAtt(cardNo, month) {
    await openIndividualMonthlyAttModal(cardNo, month);
    setTimeout(() => {
        if (currentIndividualData && currentIndividualData.day_logs) {
            printIndividualAttendanceCard();
        }
    }, 180);
}

function printIndividualAttendanceCard() {
    if (!currentIndividualData || !currentIndividualData.day_logs) {
        alert('প্রিন্ট করার মতো কর্মীর হাজিরা ডাটা এখনো লোড হয়নি!');
        return;
    }
    const emp = currentIndividualData.employee || {};
    const st = currentIndividualData.stats || {};
    const dayLogs = currentIndividualData.day_logs || [];
    const monthLbl = currentIndividualData.month || '';
    const esc = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const companyEn = document.querySelector('.printFactoryNameEn')?.innerText?.trim() || 'FAIR POLY LTD.';
    const companyBn = document.querySelector('.printFactoryNameBn')?.innerText?.trim() || 'ফেয়ার পলি লিঃ';
    const printTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    const statusBadgeHtml = (d) => {
        if (d.status === 'Present') return `<span class="jc-b jc-g">উপস্থিত</span>`;
        if (d.status === 'Late') return `<span class="jc-b jc-a">বিলম্ব (Late)</span>`;
        if (d.status === 'NightPending') return `<span class="jc-b jc-p">${esc(d.status_bn || 'নাইট শিফট (রাত ৮টায়)')}</span>`;
        if (d.status === 'Future') return `<span class="jc-b jc-s">ভবিষ্যৎ</span>`;
        if (d.status === 'Holiday') return `<span class="jc-b jc-p">${esc(d.status_bn || 'হলিডে')}</span>`;
        if (d.status === 'Weekend') return `<span class="jc-b jc-y">সাপ্তাহিক ছুটি</span>`;
        if (d.status === 'Leave') return `<span class="jc-b jc-k">${esc(d.status_bn || 'ছুটি')}</span>`;
        return `<span class="jc-b jc-r">অনুপস্থিত</span>`;
    };

    const shiftText = (d) => {
        if (d.shift_type === 'Day') return '☀️ ডে শিফট';
        if (d.shift_type === 'Night') return '🌙 নাইট শিফট';
        if (d.status === 'Holiday') return esc(d.shift_badge || 'হলিডে');
        if (d.status === 'Weekend') return 'সাপ্তাহিক ছুটি';
        if (d.status === 'Leave') return 'অনুমোদিত ছুটি';
        return '—';
    };

    const rowsHtml = dayLogs.map((d, i) => {
        const dayNum = (d.date || '').split('-')[2] || (i + 1);
        const otTxt = (d.ot_hours && d.ot_hours > 0) ? `${d.ot_hours} ঘণ্টা` : '০';
        const rowBg = (d.status === 'Weekend' || d.status === 'Holiday') ? 'background:#fafaf9;' : (i % 2 === 1 ? 'background:#f8fafc;' : '');
        return `
            <tr style="${rowBg}">
                <td style="font-weight:700;">${esc(dayNum)}</td>
                <td>${esc(d.weekday || '-')}</td>
                <td>${shiftText(d)}</td>
                <td style="font-weight:600; color:${d.in_time && d.in_time !== '-' && d.in_time !== '—' ? '#047857' : '#94a3b8'};">${esc(d.in_time || '—')}</td>
                <td style="font-weight:600; color:${d.out_time && d.out_time !== '-' && d.out_time !== '—' ? '#1d4ed8' : '#94a3b8'};">${esc(d.out_time || '—')}</td>
                <td>${esc(d.duration || '—')}</td>
                <td style="font-weight:${d.ot_hours > 0 ? '700' : '400'}; color:${d.ot_hours > 0 ? '#c2410c' : '#64748b'};">${otTxt}</td>
                <td>${statusBadgeHtml(d)}</td>
            </tr>`;
    }).join('');

    const otTotalHrs = st.total_ot_hours || 0;
    const otTotalAmt = st.ot_amount ? `৳ ${Math.round(st.ot_amount).toLocaleString()}` : (st.is_ot_exempt ? 'প্রযোজ্য নয় (স্টাফ)' : '৳ ০');
    const photoHtml = (emp.photo && !String(emp.photo).includes('default_logo'))
        ? `<img src="${emp.photo}" style="width:42px; height:48px; object-fit:cover; border-radius:4px; border:1px solid #94a3b8;">`
        : '';

    const htmlDoc = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8">
<title>Job Card - ${esc(emp.card_no)} - ${esc(monthLbl)}</title>
<style>
    @page { size: A4 portrait; margin: 7mm 8mm; }
    * { box-sizing: border-box; }
    body {
        font-family: 'Segoe UI', 'Nirmala UI', 'Kalpurush', Arial, sans-serif;
        margin: 0; padding: 0; color: #0f172a; background: #ffffff;
        -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .jc-hdr { text-align: center; border-bottom: 1.5px solid #0f172a; padding-bottom: 4px; margin-bottom: 6px; }
    .jc-co-en { font-size: 16px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; }
    .jc-co-bn { font-size: 10px; color: #475569; margin-top: 1px; }
    .jc-title { display: inline-block; margin-top: 4px; padding: 2px 14px; background: #eff6ff; border: 1px solid #1d4ed8; color: #1e3a8a; border-radius: 4px; font-size: 11px; font-weight: 800; }
    .jc-emp {
        display: flex; align-items: center; gap: 10px; border: 1px solid #cbd5e1; background: #f8fafc;
        border-radius: 5px; padding: 5px 9px; margin-bottom: 6px; font-size: 10px;
    }
    .jc-emp-grid { flex: 1; display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 2px 10px; }
    .jc-kpi { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; margin-bottom: 6px; }
    .jc-kpi-box { border: 1px solid #cbd5e1; border-radius: 4px; padding: 3px 4px; text-align: center; }
    .jc-kpi-l { display: block; font-size: 8px; color: #475569; font-weight: 600; }
    .jc-kpi-v { display: block; font-size: 10.5px; font-weight: 800; color: #0f172a; }
    table.jc-tbl { width: 100%; border-collapse: collapse; font-size: 9.2px; text-align: center; }
    table.jc-tbl th { background: #e2e8f0; color: #0f172a; border: 1px solid #64748b; padding: 3px 3px; font-weight: 700; }
    table.jc-tbl td { border: 1px solid #cbd5e1; padding: 2.3px 4px; line-height: 1.2; }
    table.jc-tbl tfoot td { background: #fff7ed; border: 1px solid #94a3b8; font-weight: 800; padding: 4px 5px; font-size: 9.8px; }
    .jc-b { display: inline-block; padding: 1px 6px; border-radius: 8px; font-size: 8.5px; font-weight: 700; white-space: nowrap; }
    .jc-g { background: #dcfce7; color: #15803d; }
    .jc-a { background: #fef3c7; color: #b45309; }
    .jc-r { background: #fee2e2; color: #b91c1c; }
    .jc-p { background: #f3e8ff; color: #6d28d9; }
    .jc-k { background: #e0f2fe; color: #0369a1; }
    .jc-y { background: #fefce8; color: #a16207; }
    .jc-s { background: #f1f5f9; color: #64748b; }
    .jc-sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 26px; margin-top: 22px; page-break-inside: avoid; }
    .jc-sign-item { text-align: center; border-top: 1px solid #334155; padding-top: 3px; font-size: 9.5px; font-weight: 700; color: #0f172a; }
    .jc-foot-meta { display: flex; justify-content: space-between; font-size: 8.5px; color: #64748b; margin-top: 6px; }
</style>
</head>
<body>
    <div class="jc-hdr">
        <div class="jc-co-en">${esc(companyEn)}</div>
        <div class="jc-co-bn">${esc(companyBn)} • কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।</div>
        <div class="jc-title">ব্যক্তিগত মাসিক হাজিরা ও জব কার্ড (INDIVIDUAL MONTHLY JOB CARD) — ${esc(monthLbl)}</div>
    </div>

    <div class="jc-emp">
        ${photoHtml}
        <div class="jc-emp-grid">
            <div><strong>কর্মীর নাম:</strong> ${esc(emp.name || '-')}</div>
            <div><strong>কার্ড নং:</strong> ${esc(emp.card_no || '-')}</div>
            <div><strong>মাস:</strong> ${esc(monthLbl)}</div>
            <div><strong>পদবী:</strong> ${esc(emp.designation || '-')}</div>
            <div><strong>সেকশন:</strong> ${esc(emp.section || '-')}</div>
            <div><strong>গ্রস বেতন:</strong> ৳ ${Number(emp.gross || 0).toLocaleString()}</div>
        </div>
    </div>

    <div class="jc-kpi">
        <div class="jc-kpi-box"><span class="jc-kpi-l">মাসের দিন</span><span class="jc-kpi-v">${st.num_days || 30}</span></div>
        <div class="jc-kpi-box" style="border-top:2px solid #16a34a;"><span class="jc-kpi-l">উপস্থিত</span><span class="jc-kpi-v" style="color:#15803d;">${st.present_days || 0}</span></div>
        <div class="jc-kpi-box" style="border-top:2px solid #dc2626;"><span class="jc-kpi-l">অনুপস্থিত</span><span class="jc-kpi-v" style="color:#b91c1c;">${st.absent_days || 0}</span></div>
        <div class="jc-kpi-box" style="border-top:2px solid #0284c7;"><span class="jc-kpi-l">ছুটি (L)</span><span class="jc-kpi-v" style="color:#0369a1;">${st.leave_days || 0}</span></div>
        <div class="jc-kpi-box" style="border-top:2px solid #eab308;"><span class="jc-kpi-l">হলিডে (H)</span><span class="jc-kpi-v" style="color:#a16207;">${st.holiday_days || 0}</span></div>
        <div class="jc-kpi-box" style="border-top:2px solid #f59e0b;"><span class="jc-kpi-l">বিলম্ব</span><span class="jc-kpi-v" style="color:#b45309;">${st.late_days || 0}</span></div>
        <div class="jc-kpi-box" style="border-top:2px solid #7c3aed;"><span class="jc-kpi-l">ডে / নাইট</span><span class="jc-kpi-v" style="color:#6d28d9;">${st.day_shifts || 0}/${st.night_shifts || 0}</span></div>
        <div class="jc-kpi-box" style="border-top:2px solid #ea580c;"><span class="jc-kpi-l">মোট ওটি</span><span class="jc-kpi-v" style="color:#c2410c;">${otTotalHrs} ঘ.</span></div>
    </div>

    <table class="jc-tbl">
        <thead>
            <tr>
                <th style="width:30px;">তাং</th>
                <th style="width:58px;">বার</th>
                <th style="width:88px;">শিফট</th>
                <th style="width:62px;">ইন-টাইম</th>
                <th style="width:62px;">আউট-টাইম</th>
                <th style="width:82px;">কাজের সময়</th>
                <th style="width:52px;">ওভারটাইম</th>
                <th style="width:88px;">স্ট্যাটাস</th>
            </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
            <tr>
                <td colspan="6" style="text-align:right;">মাসিক ওভারটাইম সাবটোটাল (Monthly OT Subtotal):</td>
                <td style="color:#c2410c;">${otTotalHrs} ঘণ্টা</td>
                <td style="color:#15803d;">${otTotalAmt}</td>
            </tr>
        </tfoot>
    </table>

    <div class="jc-sign">
        <div class="jc-sign-item">কর্মীর স্বাক্ষর (Employee)</div>
        <div class="jc-sign-item">প্রস্তুতকারী (HR &amp; Admin)</div>
        <div class="jc-sign-item">অনুমোদনকারী (Manager / GM)</div>
    </div>
    <div class="jc-foot-meta">
        <span>Fair Poly Ltd. HR &amp; Biometric Attendance System</span>
        <span>প্রিন্ট সময়: ${esc(printTime)}</span>
    </div>
</body>
</html>`;

    let iframe = document.getElementById('indivAttPrintFrame');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'indivAttPrintFrame';
        iframe.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0;';
        document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(htmlDoc);
    doc.close();
    setTimeout(() => {
        try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        } catch (e) {
            console.error('Individual print error:', e);
            alert('প্রিন্ট ডায়ালগ খোলা যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন।');
        }
    }, 180);
}

function exportIndividualAttendanceToExcel() {
    if (!currentIndividualData || !currentIndividualData.day_logs) {
        alert('এক্সেল ডাউনলোড করার মতো ডাটা পাওয়া যায়নি!');
        return;
    }

    const emp = currentIndividualData.employee || {};
    let csv = "data:text/csv;charset=utf-8,\uFEFF";
    csv += `Individual Attendance Report\n`;
    csv += `Card No:,${emp.card_no},Name:,${emp.name},Month:,${currentIndividualData.month}\n\n`;
    csv += "Date,Day,Shift,In Time,Out Time,Work Duration,OT Hours,Status\n";

    currentIndividualData.day_logs.forEach(d => {
        const row = [
            `"${d.date}"`,
            `"${d.weekday}"`,
            `"${d.shift}"`,
            `"${d.in_time}"`,
            `"${d.out_time}"`,
            `"${d.duration}"`,
            d.ot_hours,
            `"${d.status}"`
        ];
        csv += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csv);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Attendance_${emp.card_no}_${currentIndividualData.month.replace(' ', '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}


// ---------------------------------------------------------------------
// 17. MONTHLY WORKER-WISE OT SUBTOTAL (DAY-BY-DAY + ALL-MONTHS MATRIX)
// ---------------------------------------------------------------------

let currentOtSubMode = 'daily';
let currentOtSubMonth = '';
let currentOtSubData = null;

function switchOtSubMode(mode) {
    currentOtSubMode = (mode === 'all_months') ? 'all_months' : 'daily';
    const btnDaily = document.getElementById('btnOtSubModeDaily');
    const btnAll = document.getElementById('btnOtSubModeAll');
    const monthWrap = document.getElementById('otSubMonthWrap');

    if (currentOtSubMode === 'all_months') {
        if (btnDaily) { btnDaily.style.background = '#ffffff'; btnDaily.style.color = '#1e293b'; btnDaily.style.border = '1px solid #cbd5e1'; }
        if (btnAll) { btnAll.style.background = '#ea580c'; btnAll.style.color = 'white'; btnAll.style.border = 'none'; }
        if (monthWrap) monthWrap.style.display = 'none';
    } else {
        if (btnDaily) { btnDaily.style.background = '#ea580c'; btnDaily.style.color = 'white'; btnDaily.style.border = 'none'; }
        if (btnAll) { btnAll.style.background = '#ffffff'; btnAll.style.color = '#1e293b'; btnAll.style.border = '1px solid #cbd5e1'; }
        if (monthWrap) monthWrap.style.display = 'block';
    }
    loadMonthlyOtSubtotal();
}

async function loadMonthlyOtSubtotal(targetMonth) {
    const sel = document.getElementById('otSubMonthSelect');
    let m = targetMonth || (sel && sel.value ? sel.value : '') || currentOtSubMonth || '';

    const tbody = document.getElementById('otSubtotalTableBody');
    const tfoot = document.getElementById('otSubtotalTableFoot');
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="20" style="padding:25px; color:#c2410c; font-size:13px; text-align:center;">⏳ মাসিক ওটি সাবটোটাল হিসাব করা হচ্ছে... অনুগ্রহ করে অপেক্ষা করুন।</td></tr>`;
    }
    if (tfoot) tfoot.innerHTML = '';

    try {
        const url = currentOtSubMode === 'all_months'
            ? '/api/monthly-ot-subtotal?mode=all_months'
            : `/api/monthly-ot-subtotal?mode=daily${m ? `&month=${encodeURIComponent(m)}` : ''}`;
        const res = await fetch(url);
        const data = await res.json();

        if (!data.success) {
            if (tbody) tbody.innerHTML = `<tr><td colspan="20" style="padding:25px; color:#dc2626; text-align:center;">❌ ডাটা লোড করতে সমস্যা হয়েছে।</td></tr>`;
            return;
        }

        currentOtSubData = data;
        if (data.month) currentOtSubMonth = data.month;

        // Populate month dropdown
        if (sel && data.available_months && data.available_months.length > 0) {
            const activeM = data.month || currentOtSubMonth || data.available_months[0];
            sel.innerHTML = data.available_months.map(am =>
                `<option value="${am}" ${am === activeM ? 'selected' : ''}>${am}</option>`
            ).join('');
        }

        // Populate section filter
        const secSel = document.getElementById('otSubSectionFilter');
        if (secSel && data.records) {
            const curSec = secSel.value;
            const secs = new Set();
            data.records.forEach(r => { if (r.section) secs.add(r.section.trim()); });
            secSel.innerHTML = '<option value="">সকল সেকশন (All)</option>' +
                Array.from(secs).sort().map(s => `<option value="${s}">${s}</option>`).join('');
            if (curSec) secSel.value = curSec;
        }

        const titleEl = document.getElementById('otSubSheetTitle');
        if (titleEl) {
            if (currentOtSubMode === 'all_months') {
                titleEl.innerText = `ALL MONTHS WORKER-WISE OVERTIME (OT) SUBTOTAL SUMMARY (${(data.months || []).length} MONTHS)`;
            } else {
                titleEl.innerText = `MONTHLY WORKER-WISE OVERTIME (OT) SUBTOTAL — ${(data.month || '').toUpperCase()}`;
            }
        }

        filterMonthlyOtSubtotalTable();
    } catch (e) {
        console.error('Error loading monthly OT subtotal:', e);
        if (tbody) tbody.innerHTML = `<tr><td colspan="20" style="padding:25px; color:#dc2626; text-align:center;">❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।</td></tr>`;
    }
}

function filterMonthlyOtSubtotalTable() {
    if (!currentOtSubData || !currentOtSubData.records) return;
    const searchVal = (document.getElementById('otSubSearch')?.value || '').toLowerCase().trim();
    const secVal = (document.getElementById('otSubSectionFilter')?.value || '').trim();
    const onlyOt = !!(document.getElementById('otSubOnlyWithOt')?.checked);

    const filtered = currentOtSubData.records.filter(r => {
        const matchSearch = !searchVal ||
            String(r.card_no || '').toLowerCase().includes(searchVal) ||
            String(r.name || '').toLowerCase().includes(searchVal) ||
            String(r.designation || '').toLowerCase().includes(searchVal) ||
            String(r.section || '').toLowerCase().includes(searchVal);
        const matchSec = !secVal || (r.section && r.section.trim() === secVal);
        const matchOt = !onlyOt || (Number(r.subtotal_ot_hours || 0) > 0);
        return matchSearch && matchSec && matchOt;
    });

    // Update KPI cards dynamically for filtered records
    const otWorkers = filtered.filter(r => Number(r.subtotal_ot_hours || 0) > 0).length;
    const totHrs = filtered.reduce((acc, r) => acc + Number(r.subtotal_ot_hours || 0), 0);
    const totAmt = filtered.reduce((acc, r) => acc + Number(r.subtotal_ot_amount || 0), 0);

    const elW = document.getElementById('otSubStatWorkers');
    const elOW = document.getElementById('otSubStatOtWorkers');
    const elH = document.getElementById('otSubStatHours');
    const elA = document.getElementById('otSubStatAmount');
    if (elW) elW.innerText = `${filtered.length} জন`;
    if (elOW) elOW.innerText = `${otWorkers} জন`;
    if (elH) elH.innerText = `${Number(totHrs.toFixed(1)).toLocaleString()} ঘণ্টা`;
    if (elA) elA.innerText = `৳ ${Math.round(totAmt).toLocaleString()}`;

    if (currentOtSubMode === 'all_months') {
        renderMonthlyOtSubtotalAllMonths(filtered);
    } else {
        renderMonthlyOtSubtotalDaily(filtered);
    }
    renderOtSubSectionSummary(filtered);
}

function resetMonthlyOtSubtotalFilter() {
    const s = document.getElementById('otSubSearch');
    const sec = document.getElementById('otSubSectionFilter');
    const chk = document.getElementById('otSubOnlyWithOt');
    if (s) s.value = '';
    if (sec) sec.value = '';
    if (chk) chk.checked = false;
    filterMonthlyOtSubtotalTable();
}

function renderMonthlyOtSubtotalDaily(records) {
    const thead = document.getElementById('otSubtotalTableHead');
    const tbody = document.getElementById('otSubtotalTableBody');
    const tfoot = document.getElementById('otSubtotalTableFoot');
    if (!thead || !tbody || !currentOtSubData) return;

    const dayHeaders = currentOtSubData.day_headers || [];
    const numDays = dayHeaders.length;
    const monthLabel = currentOtSubData.month || currentOtSubMonth;

    let headHtml = '<tr style="background:#1e293b; color:white; font-weight:bold;">';
    headHtml += '<th style="border:1px solid #475569; padding:5px 3px;">SL</th>';
    headHtml += '<th style="border:1px solid #475569; padding:5px 4px;">Card</th>';
    headHtml += '<th style="border:1px solid #475569; padding:5px 6px; text-align:left; min-width:130px;">Name</th>';
    headHtml += '<th style="border:1px solid #475569; padding:5px 4px;">Section</th>';
    dayHeaders.forEach(dh => {
        const bg = dh.is_holiday ? 'background:#6d28d9; color:#f3e8ff;' : (dh.is_friday ? 'background:#92400e; color:#fef3c7;' : '');
        const tip = dh.is_holiday ? ` (হলিডে: ${dh.holiday_title || 'সরকারি/ফ্যাক্টরি ছুটি'})` : (dh.is_friday ? ' (শুক্রবার)' : '');
        headHtml += `<th style="border:1px solid #475569; padding:4px 2px; min-width:22px; font-size:10px; ${bg}" title="${dh.date}${tip}">${dh.day}</th>`;
    });
    headHtml += '<th style="border:1px solid #475569; padding:5px 4px; background:#0f172a;">OT দিন</th>';
    headHtml += '<th style="border:1px solid #475569; padding:5px 5px; background:#c2410c; color:white;">মাসিক OT সাবটোটাল (ঘণ্টা)</th>';
    headHtml += '<th style="border:1px solid #475569; padding:5px 4px; background:#334155;">OT রেট</th>';
    headHtml += '<th style="border:1px solid #475569; padding:5px 6px; background:#92400e; color:#fef3c7;">মাসিক OT টাকা</th>';
    headHtml += '</tr>';
    thead.innerHTML = headHtml;

    if (!records.length) {
        tbody.innerHTML = `<tr><td colspan="${numDays + 8}" style="padding:25px; color:#64748b; text-align:center;">ফিল্টারের সাথে কোনো ওয়ার্কার পাওয়া যায়নি।</td></tr>`;
        if (tfoot) tfoot.innerHTML = '';
        return;
    }

    const dayTotals = new Array(numDays).fill(0);
    let totOtDays = 0, totHrs = 0, totAmt = 0;
    let bodyHtml = '';

    records.forEach((r, idx) => {
        const subH = Number(r.subtotal_ot_hours || 0);
        const subTk = Number(r.subtotal_ot_amount || 0);
        totOtDays += Number(r.ot_days_count || 0);
        totHrs += subH;
        totAmt += subTk;

        bodyHtml += `<tr style="border-bottom:1px solid #cbd5e1; ${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 2px;">${idx + 1}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 3px; font-weight:bold;">${r.card_no}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 6px; text-align:left; white-space:nowrap;">
            <a href="javascript:void(0)" onclick="openIndividualMonthlyAttModal('${r.card_no}', '${monthLabel}')" style="color:#1d4ed8; text-decoration:none; font-weight:600;" title="পুরো মাসের বিস্তারিত দেখুন">${r.name}</a>
        </td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 4px; font-size:10.5px;">${r.section}</td>`;

        const dList = r.daily_ot || [];
        for (let i = 0; i < numDays; i++) {
            const hv = Number(dList[i] || 0);
            dayTotals[i] += hv;
            const isFri = dayHeaders[i] && dayHeaders[i].is_friday;
            let cellStyle = isFri ? 'background:#fefce8; color:#a16207;' : 'color:#94a3b8;';
            if (hv > 0) cellStyle = 'background:#fff7ed; color:#c2410c; font-weight:bold;';
            bodyHtml += `<td style="border:1px solid #cbd5e1; padding:3px 2px; font-size:10.5px; ${cellStyle}">${hv > 0 ? hv : '·'}</td>`;
        }

        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 3px; font-weight:600;">${r.ot_days_count || 0}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 5px; font-weight:bold; color:#c2410c; background:#ffedd5; font-size:12px;">${subH > 0 ? subH : 0}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 4px; font-size:10.5px;">${r.is_ot_exempt ? '-' : Number(r.ot_rate || 0).toFixed(2)}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:4px 6px; font-weight:bold; color:#92400e; background:#fef9c3; white-space:nowrap;">৳ ${Math.round(subTk).toLocaleString()}</td>`;
        bodyHtml += '</tr>';
    });

    tbody.innerHTML = bodyHtml;

    if (tfoot) {
        let footHtml = '<tr style="background:#e2e8f0; font-weight:bold; border-top:2px solid #64748b;">';
        footHtml += `<td colspan="4" style="border:1px solid #94a3b8; padding:6px 8px; text-align:right;">সর্বমোট (Grand Subtotal — ${records.length} জন):</td>`;
        for (let i = 0; i < numDays; i++) {
            const dv = Number(dayTotals[i].toFixed(1));
            footHtml += `<td style="border:1px solid #94a3b8; padding:4px 2px; font-size:10px; color:${dv > 0 ? '#9a3412' : '#64748b'};">${dv > 0 ? dv : 0}</td>`;
        }
        footHtml += `<td style="border:1px solid #94a3b8; padding:5px 3px;">${totOtDays}</td>`;
        footHtml += `<td style="border:1px solid #94a3b8; padding:5px 6px; color:#c2410c; background:#fed7aa; font-size:12.5px;">${Number(totHrs.toFixed(1)).toLocaleString()} ঘণ্টা</td>`;
        footHtml += `<td style="border:1px solid #94a3b8; padding:5px 4px;">-</td>`;
        footHtml += `<td style="border:1px solid #94a3b8; padding:5px 6px; color:#92400e; background:#fef08a; font-size:12.5px; white-space:nowrap;">৳ ${Math.round(totAmt).toLocaleString()}</td>`;
        footHtml += '</tr>';
        tfoot.innerHTML = footHtml;
    }
}

function renderMonthlyOtSubtotalAllMonths(records) {
    const thead = document.getElementById('otSubtotalTableHead');
    const tbody = document.getElementById('otSubtotalTableBody');
    const tfoot = document.getElementById('otSubtotalTableFoot');
    if (!thead || !tbody || !currentOtSubData) return;

    const months = currentOtSubData.months || [];

    let headHtml = '<tr style="background:#1e293b; color:white; font-weight:bold;">';
    headHtml += '<th style="border:1px solid #475569; padding:6px 4px;">SL</th>';
    headHtml += '<th style="border:1px solid #475569; padding:6px 5px;">Card No</th>';
    headHtml += '<th style="border:1px solid #475569; padding:6px 8px; text-align:left; min-width:150px;">Employee Name</th>';
    headHtml += '<th style="border:1px solid #475569; padding:6px 6px;">Section</th>';
    headHtml += '<th style="border:1px solid #475569; padding:6px 5px;">OT রেট</th>';
    months.forEach(m => {
        headHtml += `<th style="border:1px solid #475569; padding:6px 5px; white-space:nowrap;">${m.short}<br><span style="font-size:9.5px; font-weight:normal; color:#cbd5e1;">(ঘণ্টা)</span></th>`;
    });
    headHtml += '<th style="border:1px solid #475569; padding:6px 6px; background:#c2410c; color:white;">মোট OT সাবটোটাল (ঘণ্টা)</th>';
    headHtml += '<th style="border:1px solid #475569; padding:6px 6px; background:#92400e; color:#fef3c7;">মোট OT টাকা (আনুমানিক)</th>';
    headHtml += '</tr>';
    thead.innerHTML = headHtml;

    if (!records.length) {
        tbody.innerHTML = `<tr><td colspan="${months.length + 7}" style="padding:25px; color:#64748b; text-align:center;">ফিল্টারের সাথে কোনো ওয়ার্কার পাওয়া যায়নি।</td></tr>`;
        if (tfoot) tfoot.innerHTML = '';
        return;
    }

    const mTotals = {};
    months.forEach(m => { mTotals[m.ym] = 0; });
    let grandHrs = 0, grandAmt = 0;
    let bodyHtml = '';

    records.forEach((r, idx) => {
        const subH = Number(r.subtotal_ot_hours || 0);
        const subTk = Number(r.subtotal_ot_amount || 0);
        grandHrs += subH;
        grandAmt += subTk;

        bodyHtml += `<tr style="border-bottom:1px solid #cbd5e1; ${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 3px;">${idx + 1}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:bold;">${r.card_no}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:left; font-weight:600; color:#0f172a;">${r.name}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 5px; font-size:11px;">${r.section}</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 4px;">${r.is_ot_exempt ? '-' : Number(r.ot_rate || 0).toFixed(2)}</td>`;

        months.forEach(m => {
            const hv = Number((r.monthly_ot && r.monthly_ot[m.ym]) || 0);
            mTotals[m.ym] += hv;
            const style = hv > 0 ? 'background:#fff7ed; color:#c2410c; font-weight:bold; cursor:pointer;' : 'color:#94a3b8;';
            const clickAttr = hv > 0 ? `onclick="openIndividualMonthlyAttModal('${r.card_no}', '${m.label}')" title="${m.label} মাসের বিস্তারিত দেখুন"` : '';
            bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 4px; ${style}" ${clickAttr}>${hv > 0 ? hv : '০'}</td>`;
        });

        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 6px; font-weight:bold; color:#c2410c; background:#ffedd5; font-size:12px;">${subH} ঘণ্টা</td>`;
        bodyHtml += `<td style="border:1px solid #cbd5e1; padding:5px 6px; font-weight:bold; color:#92400e; background:#fef9c3; white-space:nowrap;">৳ ${Math.round(subTk).toLocaleString()}</td>`;
        bodyHtml += '</tr>';
    });

    tbody.innerHTML = bodyHtml;

    if (tfoot) {
        let footHtml = '<tr style="background:#e2e8f0; font-weight:bold; border-top:2px solid #64748b;">';
        footHtml += `<td colspan="5" style="border:1px solid #94a3b8; padding:7px 8px; text-align:right;">সর্বমোট (Grand Subtotal — ${records.length} জন):</td>`;
        months.forEach(m => {
            const mv = Number((mTotals[m.ym] || 0).toFixed(1));
            footHtml += `<td style="border:1px solid #94a3b8; padding:6px 4px; color:#9a3412;">${mv.toLocaleString()}</td>`;
        });
        footHtml += `<td style="border:1px solid #94a3b8; padding:6px 6px; color:#c2410c; background:#fed7aa; font-size:12.5px;">${Number(grandHrs.toFixed(1)).toLocaleString()} ঘণ্টা</td>`;
        footHtml += `<td style="border:1px solid #94a3b8; padding:6px 6px; color:#92400e; background:#fef08a; font-size:12.5px; white-space:nowrap;">৳ ${Math.round(grandAmt).toLocaleString()}</td>`;
        footHtml += '</tr>';
        tfoot.innerHTML = footHtml;
    }
}

function renderOtSubSectionSummary(records) {
    const tbody = document.getElementById('otSubSectionSummaryBody');
    const tfoot = document.getElementById('otSubSectionSummaryFoot');
    if (!tbody) return;

    const secOrder = ['Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Factory staff', 'Head Office'];
    const map = {};
    records.forEach(r => {
        const s = (r.section || 'Production').trim();
        if (!map[s]) map[s] = { section: s, workers: 0, otWorkers: 0, hrs: 0, amt: 0 };
        map[s].workers += 1;
        const h = Number(r.subtotal_ot_hours || 0);
        if (h > 0) map[s].otWorkers += 1;
        map[s].hrs += h;
        map[s].amt += Number(r.subtotal_ot_amount || 0);
    });

    const list = Object.values(map).sort((a, b) => {
        const ia = secOrder.indexOf(a.section);
        const ib = secOrder.indexOf(b.section);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.section.localeCompare(b.section);
    });

    let totW = 0, totOW = 0, totH = 0, totA = 0;
    tbody.innerHTML = list.map((ss, i) => {
        totW += ss.workers;
        totOW += ss.otWorkers;
        totH += ss.hrs;
        totA += ss.amt;
        return `
            <tr style="${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
                <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:left; font-weight:600;">${ss.section}</td>
                <td style="border:1px solid #cbd5e1; padding:6px 6px;">${ss.workers} জন</td>
                <td style="border:1px solid #cbd5e1; padding:6px 6px; color:#047857; font-weight:600;">${ss.otWorkers} জন</td>
                <td style="border:1px solid #cbd5e1; padding:6px 6px; color:#c2410c; font-weight:bold;">${Number(ss.hrs.toFixed(1)).toLocaleString()} ঘণ্টা</td>
                <td style="border:1px solid #cbd5e1; padding:6px 8px; color:#92400e; font-weight:bold; background:#fefce8;">৳ ${Math.round(ss.amt).toLocaleString()}</td>
            </tr>
        `;
    }).join('');

    if (tfoot) {
        tfoot.innerHTML = `
            <tr style="background:#e2e8f0; border-top:2px solid #64748b;">
                <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:left;">সর্বমোট (Grand Total)</td>
                <td style="border:1px solid #94a3b8; padding:6px 6px;">${totW} জন</td>
                <td style="border:1px solid #94a3b8; padding:6px 6px; color:#047857;">${totOW} জন</td>
                <td style="border:1px solid #94a3b8; padding:6px 6px; color:#c2410c;">${Number(totH.toFixed(1)).toLocaleString()} ঘণ্টা</td>
                <td style="border:1px solid #94a3b8; padding:6px 8px; color:#92400e; background:#fef08a;">৳ ${Math.round(totA).toLocaleString()}</td>
            </tr>
        `;
    }
}

function exportMonthlyOtSubtotalExcel() {
    const sel = document.getElementById('otSubMonthSelect');
    const secSel = document.getElementById('otSubSectionFilter');
    const m = (sel && sel.value) ? sel.value : (currentOtSubMonth || '');
    const sec = (secSel && secSel.value) ? secSel.value : '';
    const qs = new URLSearchParams();
    if (m) qs.set('month', m);
    if (sec) qs.set('section', sec);
    window.location.href = `/api/monthly-ot-subtotal/export-excel?${qs.toString()}`;
}


// ---------------------------------------------------------------------
// 18. EXECUTIVE HR MONITORING DASHBOARD & 3-MONTH TOP 10 CLEAN WORKERS
// ---------------------------------------------------------------------

let currentDashboardData = null;
let currentDashWatchMode = 'late';

async function loadDashboard(forceRefresh) {
    try {
        const res = await fetch('/api/dashboard-summary');
        const data = await res.json();
        if (!data.success) return;
        currentDashboardData = data;
        renderDashboard(data);
    } catch (e) {
        console.error('Error loading dashboard:', e);
    }
}

function renderDashboard(data) {
    const meta = data.meta || {};
    const wf = data.workforce || {};
    const att = data.today_attendance || {};
    const ot = data.ot_overview || {};
    const pay = data.payroll_overview || {};
    const alerts = data.alerts || {};

    // 1. Hero status pills + Top nav LAN pill
    const elToday = document.getElementById('dashTodayLabel');
    if (elToday) {
        elToday.innerText = `📅 আজ: ${meta.today_date || ''} (${meta.today_weekday_bn || ''}) | 🕒 ${meta.now_time_ampm || ''}`;
    }

    const devPill = document.getElementById('dashDevicePill');
    const ipPort = `${meta.device_ip || '192.168.0.201'}:${meta.device_port || 4370}`;
    if (devPill) {
        if (meta.is_cloud_render) {
            devPill.className = 'dash-pill online';
            devPill.innerText = '☁️ ক্লাউড লাইভ মোড (অফিস পিসি থেকে অটো-সিঙ্ক)';
        } else {
            devPill.className = `dash-pill ${meta.device_online ? 'online' : 'offline'}`;
            const cloudInfo = meta.last_cloud_push ? ` | ☁️ অটো-অনলাইন: ${meta.last_cloud_push}` : ' | ☁️ অটো-অনলাইন চালু';
            devPill.innerText = (meta.device_online
                ? `🟢 ZKTeco অনলাইন (${ipPort})`
                : `🟡 ZKTeco স্ট্যান্ডবাই (${ipPort})`) + cloudInfo;
        }
    }

    const topLanPill = document.getElementById('topDailyDevicePill');
    if (topLanPill) {
        if (meta.is_cloud_render) {
            topLanPill.innerText = '☁️ ক্লাউড';
            topLanPill.title = 'ক্লাউড অটো-সিঙ্ক চালু';
        } else {
            topLanPill.innerText = meta.device_online ? '🟢 লাইভ LAN' : '🟡 অফলাইন';
            topLanPill.title = meta.device_online
                ? `ZKTeco লাইভ LAN সংযুক্ত (${meta.device_ip || ''})`
                : `ZKTeco LAN অফলাইন (${meta.device_ip || ''})`;
        }
    }

    const lpPill = document.getElementById('dashLatestPunchPill');
    if (lpPill) {
        lpPill.innerText = `🕒 সর্বশেষ পাঞ্চ: ${meta.latest_punch || 'নেই'} (${(meta.total_saved_punches || 0).toLocaleString()} টি সেভ)`;
    }

    const pubBtn = document.getElementById('btnDashPublishOnline');
    if (pubBtn) {
        pubBtn.style.display = meta.is_cloud_render ? 'none' : 'inline-flex';
    }

    // 2. KPI Cards
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
    const setHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };

    setTxt('dashKpiTotalEmp', `${wf.total_employees || 0} জন`);
    setTxt('dashKpiTotalEmpMeta', `ছবি সংযুক্ত: ${wf.with_photo || 0}/${wf.total_employees || 0} জন • তালিকা দেখুন →`);

    const lo = data.leave_overview || {};
    const leaveTodayCnt = lo.on_leave_today ?? att.leave_count ?? 0;
    const leavePendingCnt = lo.pending_count ?? att.pending_leave_count ?? 0;
    const lbt = lo.by_type || att.leave_by_type || {};

    const ho = data.holiday_overview || {};
    if (att.is_holiday || ho.is_today_holiday) {
        const hTitle = att.holiday_title || ho.today_holiday_title || 'সরকারি/ফ্যাক্টরি ছুটি';
        setTxt('dashKpiPresent', `🎉 আজ হলিডে`);
        setHtml('dashKpiAttChips', `<span class="dash-mini-chip" style="background:#f3e8ff; color:#6d28d9;" onclick="event.stopPropagation(); openHolidayCalendarTab()">🎉 ${hTitle}</span> <span class="dash-mini-chip" style="background:#dcfce7; color:#15803d;">ডিউটি: ${att.present_count || 0} জন</span>`);
    } else if (att.is_friday) {
        setTxt('dashKpiPresent', `শুক্রবার ছুটি`);
        setHtml('dashKpiAttChips', `<span class="dash-mini-chip" style="background:#fef3c7; color:#92400e;">🏖️ সাপ্তাহিক ছুটি</span> <span class="dash-mini-chip" style="background:#dcfce7; color:#15803d;">ডিউটি: ${att.present_count || 0} জন</span>`);
    } else {
        const nextHol = (ho.upcoming_holidays && ho.upcoming_holidays.length) ? ho.upcoming_holidays[0] : null;
        const nextHolChip = (nextHol && nextHol.days_left <= 7)
            ? `<span class="dash-mini-chip" style="background:#f3e8ff; color:#6d28d9;" onclick="event.stopPropagation(); openHolidayCalendarTab()" title="${nextHol.title_bn}">🎉 ${nextHol.date_bn} হলিডে</span>`
            : '';
        setTxt('dashKpiPresent', `${att.present_count || 0} জন (${att.attendance_pct || 0}%)`);
        setHtml('dashKpiAttChips', `
            <span class="dash-mini-chip" style="background:#fef3c7; color:#b45309;" onclick="event.stopPropagation(); dashGoDailyAtt('Late')">⏰ বিলম্ব: ${att.late_count || 0}</span>
            <span class="dash-mini-chip" style="background:#fee2e2; color:#b91c1c;" onclick="event.stopPropagation(); dashGoDailyAtt('Absent')">❌ অনুপস্থিত: ${att.absent_count || 0}</span>
            <span class="dash-mini-chip" style="background:#ecfeff; color:#0e7490;" onclick="event.stopPropagation(); switchMainModule('leave')">🏖️ ছুটি: ${leaveTodayCnt}</span>
            ${nextHolChip}
        `);
    }

    // Card 3: On Leave Today (shows names right on the KPI card too!)
    setTxt('dashKpiOnLeave', `${toBnNum(leaveTodayCnt)} জন`);
    const pendText = leavePendingCnt > 0 ? ` • <strong style="color:#b45309;">⏳ পেন্ডিং: ${toBnNum(leavePendingCnt)}</strong>` : '';
    const leaveNames = (lo.today_list || att.leave_list || []).slice(0, 2).map(w => w.name).join(', ');
    const namesSuffix = leaveNames ? `<div style="margin-top:3px; color:#0e7490; font-weight:700; font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">👤 ${leaveNames}${leaveTodayCnt > 2 ? ` +${toBnNum(leaveTodayCnt - 2)} জন` : ''}</div>` : '';
    setHtml('dashKpiOnLeaveMeta', `CL: ${toBnNum(lbt.CL || 0)} • SL: ${toBnNum(lbt.SL || 0)} • EL: ${toBnNum(lbt.EL || 0)}${pendText} →${namesSuffix}`);
    updateLeaveNavBadges(leaveTodayCnt, leavePendingCnt);

    setTxt('dashKpiShifts', `☀️ ${att.day_shift_count || 0} / 🌙 ${att.night_shift_count || 0}`);
    setTxt('dashKpiShiftMeta', `আজকের পাঞ্চ: ${att.total_punches || 0} টি • আজকের ওটি: ${att.today_ot_hours || 0} ঘণ্টা →`);

    const curOt = ot.current_month || {};
    const prevOt = ot.prev_month || {};
    setTxt('dashKpiOtTitle', `ওটি সাবটোটাল (${curOt.month || ''})`);
    setTxt('dashKpiOtHours', `${Number(curOt.total_ot_hours || 0).toLocaleString()} ঘণ্টা`);
    setTxt('dashKpiOtMeta', `৳ ${Math.round(curOt.total_ot_amount || 0).toLocaleString()} (${curOt.ot_worker_count || 0} জন) • গত মাস: ${Number(prevOt.total_ot_hours || 0).toLocaleString()}h →`);

    const liveMtd = data.live_mtd_payroll || {};
    const mtdMeta = liveMtd.meta || {};
    const mtdTot = liveMtd.totals || {};
    if (mtdTot && mtdTot.total_payable !== undefined) {
        setTxt('dashKpiPayTitle', `চলতি মাসের লাইভ বেতন (${mtdMeta.month_str || ''} • ১–${toBnNum(mtdMeta.as_of_day || 0)} দিন)`);
        setTxt('dashKpiPayNet', `৳ ${Math.round(mtdTot.total_payable || 0).toLocaleString()}`);
        const savedLine = pay.month ? `<div style="margin-top:3px; color:#475569; font-size:11px;">সেভড শিট (${pay.month}): ৳ ${Math.round(pay.total_payable || 0).toLocaleString()}</div>` : '';
        setHtml('dashKpiPayMeta', `মূল: ৳ ${Math.round(mtdTot.earned_net || 0).toLocaleString()} + ওটি: ৳ ${Math.round(mtdTot.total_ot_amount || 0).toLocaleString()} (${toBnNum(mtdMeta.as_of_day || 0)}/${toBnNum(mtdMeta.days_in_month || 31)} দিন) →${savedLine}`);
    } else {
        setTxt('dashKpiPayTitle', `স্যালারি শিট (${pay.month || 'সর্বশেষ'})`);
        setTxt('dashKpiPayNet', `৳ ${Math.round(pay.total_payable || 0).toLocaleString()}`);
        setTxt('dashKpiPayMeta', `নেট: ৳ ${Math.round(pay.total_net || 0).toLocaleString()} + ওটি: ৳ ${Math.round(pay.total_ot_amount || 0).toLocaleString()} →`);
    }

    const alertCnt = (alerts.missing_photo?.length || 0) + (alerts.missing_info?.length || 0) + (alerts.unmatched_pins?.length || 0) + (alerts.pending_transfer_ids?.length || 0);
    setTxt('dashKpiAlerts', `${alertCnt} টি`);
    setTxt('dashKpiAlertsMeta', `ছবি বাকি: ${alerts.missing_photo?.length || 0} • তথ্য বাকি: ${alerts.missing_info?.length || 0} • অমিল ID: ${alerts.unmatched_pins?.length || 0}`);

    // 3. Top 10 Clean-Image & Best Performers (3 Months)
    setTxt('dashTop10PeriodBadge', meta.top10_period_label || 'গত ৩ মাস');
    const top10Info = data.top_clean_workers_3m || {};
    setTxt('dashTop10Sub', `মোট ${top10Info.eligible_count || 0} জন নিয়মিত কর্মীর (${(top10Info.period_months || []).join(', ')}) মধ্যে শূন্য অনুপস্থিতি, সময়ানুবর্তিতা ও কাজের নিষ্ঠায় শীর্ষ ১০ জন।`);
    renderDashboardTop10();

    // 4. 7-Day Trend Bar Chart
    renderDashboardSevenDayChart(data.seven_day_trend || []);

    // 5. Section Breakdown Table
    renderDashboardSectionTable(data.section_breakdown || []);

    // 6. Watchlist (Late / Absent)
    renderDashboardWatchList();

    // 7. Current Month Top OT Workers
    renderDashboardTopOt(ot.top_ot_workers_current || [], curOt.month || '');

    // 8. HR & Device Alerts
    renderDashboardAlerts(alerts);
}

function renderDashboardTop10() {
    const tbody = document.getElementById('dashTop10Body');
    if (!tbody || !currentDashboardData) return;

    const allRanked = (currentDashboardData.top_clean_workers_3m && currentDashboardData.top_clean_workers_3m.ranked_workers) || [];
    const secFilter = (document.getElementById('dashTop10SectionFilter')?.value || '').trim();
    const topMonths = (currentDashboardData.top_clean_workers_3m && currentDashboardData.top_clean_workers_3m.period_months) || [];
    const latestFullMonth = topMonths.length > 0 ? topMonths[topMonths.length - 1] : '';

    const filtered = secFilter
        ? allRanked.filter(w => (w.section || '').trim().toLowerCase() === secFilter.toLowerCase())
        : allRanked;
    const top10 = filtered.slice(0, 10);

    if (!top10.length) {
        tbody.innerHTML = `<tr><td colspan="9" style="padding:20px; color:#64748b;">এই সেকশনে গত ৩ মাসের নিয়মিত কর্মী পাওয়া যায়নি।</td></tr>`;
        return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    tbody.innerHTML = top10.map((w, idx) => {
        const rankBadge = idx < 3
            ? `<span style="font-size:16px;">${medals[idx]}</span>`
            : `<span style="background:#f1f5f9; color:#334155; padding:2px 8px; border-radius:999px; font-weight:800; font-size:11.5px;">#${idx + 1}</span>`;
        const avatarHtml = w.photo
            ? `<img src="${w.photo}" class="dash-avatar-sm" alt="">`
            : `<span class="dash-avatar-sm" style="display:inline-flex; align-items:center; justify-content:center; font-size:13px;">👤</span>`;
        const absBadge = w.absent_days === 0
            ? `<span style="background:#dcfce7; color:#15803d; padding:2px 8px; border-radius:999px; font-weight:800;">০ দিন ✓</span>`
            : `<span style="background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:999px; font-weight:700;">${w.absent_days} দিন</span>`;
        const lateBadge = w.late_days === 0
            ? `<span style="background:#dcfce7; color:#15803d; padding:2px 8px; border-radius:999px; font-weight:800;">০ দিন ✓</span>`
            : `<span style="background:#fee2e2; color:#b91c1c; padding:2px 8px; border-radius:999px; font-weight:700;">${w.late_days} দিন</span>`;
        const otTxt = w.is_factory_staff
            ? `<span style="color:#64748b; font-size:11px;">স্টাফ (N/A)</span>`
            : `<strong style="color:#c2410c;">${w.ot_hours} ঘণ্টা</strong>`;
        const b = w.breakdown || {};
        const tip = `উপস্থিতি: ${b.attendance}/35 | শূন্য অনুপস্থিতি: ${b.zero_absent}/25 | সময়ানুবর্তিতা: ${b.punctuality}/25 | নিষ্ঠা: ${b.dedication}/10 | ফাইল: ${b.compliance}/5`;
        const scorePct = Math.min(100, Math.max(0, Number(w.score || 0)));

        return `
            <tr style="${idx < 3 ? 'background:#fffef2;' : ''}">
                <td>${rankBadge}</td>
                <td style="text-align:left;">
                    <div style="display:flex; align-items:center; gap:9px;">
                        ${avatarHtml}
                        <div>
                            <a href="javascript:void(0)" onclick="dashOpenEmployeeFile(${w.db_id})" style="color:#0f172a; font-weight:800; text-decoration:none;" title="পার্সোনাল ফাইল খুলুন">${w.name}</a>
                            <div style="font-size:11px; color:#64748b;">ID: <b>${w.card_no}</b> • ${w.designation}</div>
                        </div>
                    </div>
                </td>
                <td><span style="background:#eff6ff; color:#1d4ed8; padding:2px 8px; border-radius:6px; font-weight:700; font-size:11px;">${w.section}</span></td>
                <td><strong style="color:#15803d;">${w.present_days} দিন</strong> <span style="font-size:10.5px; color:#64748b;">(${w.att_pct}%)</span></td>
                <td>${absBadge}</td>
                <td>${lateBadge}</td>
                <td>${otTxt}</td>
                <td title="${tip}" style="cursor:help;">
                    <strong style="color:#0f766e; font-size:13px;">${w.score}</strong>
                    <div class="dash-score-bar-bg"><div class="dash-score-bar-fill" style="width:${scorePct}%;"></div></div>
                </td>
                <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-sm" style="background:#0284c7; color:white; border:none; padding:3px 7px; border-radius:4px; font-size:11px; font-weight:700; cursor:pointer;" onclick="openIndividualMonthlyAttModal('${w.card_no}', '${latestFullMonth}')">👁️ হাজিরা</button>
                    <button type="button" class="btn btn-sm" style="background:#475569; color:white; border:none; padding:3px 7px; border-radius:4px; font-size:11px; font-weight:700; cursor:pointer; margin-left:3px;" onclick="dashOpenEmployeeFile(${w.db_id})">📁 ফাইল</button>
                </td>
            </tr>
        `;
    }).join('');
}

function renderDashboardSevenDayChart(trend) {
    const container = document.getElementById('dashSevenDayChart');
    if (!container) return;
    if (!trend.length) {
        container.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:#64748b; padding:30px;">কোনো ডাটা নেই।</div>`;
        return;
    }

    const maxTot = Math.max(1, ...trend.map(d => (d.present || 0) + (d.absent || 0)));
    container.innerHTML = trend.map(d => {
        const isOff = d.is_friday || d.is_holiday;
        const pPct = isOff ? 0 : Math.round(((d.present || 0) / maxTot) * 100);
        const aPct = isOff ? 0 : Math.round(((d.absent || 0) / maxTot) * 100);
        const barInner = d.is_holiday
            ? `<div style="width:100%; height:40%; background:linear-gradient(180deg,#8b5cf6,#6d28d9); border-radius:4px;" title="হলিডে: ${d.holiday_title || 'সরকারি/ফ্যাক্টরি ছুটি'}"></div>`
            : (d.is_friday
                ? `<div class="dash-bar-friday" style="height:35%;" title="শুক্রবার সাপ্তাহিক ছুটি"></div>`
                : `<div class="dash-bar-present" style="height:${pPct}%;"></div><div class="dash-bar-absent" style="height:${aPct}%;"></div>`);
        const topLbl = d.is_holiday ? 'হলিডে' : (d.is_friday ? 'ছুটি' : `${d.present}`);
        const topColor = d.is_holiday ? '#6d28d9' : (d.is_friday ? '#b45309' : '#15803d');
        const otBadge = d.ot_hours > 0
            ? `<span style="background:#ffedd5; color:#c2410c; font-size:9.5px; font-weight:800; padding:1px 5px; border-radius:4px;">⚡${d.ot_hours}h</span>`
            : `<span style="font-size:9.5px; color:#94a3b8;">0h</span>`;

        return `
            <div class="dash-bar-col" onclick="dashGoDailyAttDate('${d.date}')" title="${d.date} (${d.weekday_bn})${d.is_holiday ? ' — হলিডে: ' + d.holiday_title : ''} — উপস্থিত: ${d.present}, অনুপস্থিত: ${d.absent}, ওটি: ${d.ot_hours} ঘণ্টা। ক্লিক করে দেখুন।">
                <div style="font-size:11px; font-weight:800; color:${topColor};">${topLbl}</div>
                <div class="dash-bar-stack">${barInner}</div>
                ${otBadge}
                <div style="font-size:10.5px; font-weight:700; color:#1e293b;">${d.label_short}</div>
                <div style="font-size:9.5px; color:#64748b;">${d.weekday_bn.slice(0, 4)}</div>
            </div>
        `;
    }).join('');
}

function renderDashboardSectionTable(sections) {
    const tbody = document.getElementById('dashSectionTableBody');
    if (!tbody) return;
    if (!sections.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="padding:18px; color:#64748b;">কোনো সেকশন ডাটা নেই।</td></tr>`;
        return;
    }

    tbody.innerHTML = sections.map(s => `
        <tr>
            <td style="text-align:left; font-weight:800;">
                <a href="javascript:void(0)" onclick="dashGoDailyAtt('', '${s.section}')" style="color:#1d4ed8; text-decoration:none;" title="এই সেকশনের আজকের হাজিরা দেখুন">${s.section} →</a>
            </td>
            <td style="font-weight:700;">${s.total_workers}</td>
            <td style="color:#15803d; font-weight:700;">${s.today_present}</td>
            <td style="color:#b45309; font-weight:600;">${s.today_late}</td>
            <td style="color:${s.today_absent > 0 ? '#b91c1c' : '#64748b'}; font-weight:700;">${s.today_absent}</td>
            <td>
                <a href="javascript:void(0)" onclick="dashGoMonthlyOT('${s.section}')" style="color:#c2410c; font-weight:800; text-decoration:none;" title="এই সেকশনের মাসিক ওটি সাবটোটাল দেখুন">${s.cur_month_ot_hours}h</a>
            </td>
            <td style="color:#92400e; font-weight:700;">৳ ${Math.round(s.cur_month_ot_amount || 0).toLocaleString()}</td>
        </tr>
    `).join('');
}

function switchDashWatchList(mode) {
    currentDashWatchMode = (mode === 'absent' || mode === 'leave') ? mode : 'late';
    const bLate = document.getElementById('dashBtnWatchLate');
    const bAbs = document.getElementById('dashBtnWatchAbsent');
    const bLeave = document.getElementById('dashBtnWatchLeave');
    [bLate, bAbs, bLeave].forEach(b => {
        if (!b) return;
        b.classList.remove('active');
        b.style.background = '';
        b.style.borderColor = '';
        b.style.color = '';
    });
    if (currentDashWatchMode === 'absent') {
        if (bAbs) bAbs.classList.add('active');
    } else if (currentDashWatchMode === 'leave') {
        if (bLeave) bLeave.classList.add('active');
    } else {
        if (bLate) bLate.classList.add('active');
    }
    renderDashboardWatchList();
}

function renderDashboardWatchList() {
    const box = document.getElementById('dashWatchListBody');
    if (!box || !currentDashboardData) return;
    const att = currentDashboardData.today_attendance || {};
    const lo = currentDashboardData.leave_overview || {};
    const curMonth = (currentDashboardData.meta && currentDashboardData.meta.current_month) || '';

    const bLeave = document.getElementById('dashBtnWatchLeave');
    const leaveList = lo.today_list || att.leave_list || [];
    if (bLeave) bLeave.innerText = `🏖️ ছুটি (${leaveList.length})`;

    if (currentDashWatchMode === 'leave') {
        if (!leaveList.length) {
            box.innerHTML = `<div style="padding:18px; text-align:center; color:#0e7490; font-weight:600; font-size:12.5px;">🏖️ আজ কোনো কর্মী ছুটিতে নেই। <br><a href="javascript:void(0)" onclick="switchMainModule('leave')" style="color:#0284c7; text-decoration:underline; font-size:12px;">লিভ ম্যানেজমেন্ট খুলুন →</a></div>`;
            return;
        }
        box.innerHTML = leaveList.map(w => `
            <div class="dash-list-item" onclick="openEmpLeaveRegisterFromHub(${w.db_id})">
                <div>
                    <strong style="color:#0f172a;">${w.name}</strong>
                    <div style="font-size:11px; color:#64748b;">ID: ${w.card_no} • ${w.section} • ${w.from_date} → ${w.to_date}</div>
                </div>
                <span style="background:#ecfeff; color:#0e7490; border:1px solid #a5f3fc; padding:2px 8px; border-radius:6px; font-weight:700; font-size:11px; white-space:nowrap;">
                    ${w.leave_type} (${toBnNum(w.days)} দিন)
                </span>
            </div>
        `).join('');
        return;
    }

    const list = currentDashWatchMode === 'absent' ? (att.absent_list || []) : (att.late_list || []);

    if (!list.length) {
        box.innerHTML = `<div style="padding:18px; text-align:center; color:#15803d; font-weight:600; font-size:12.5px;">✅ আজ কোনো ${currentDashWatchMode === 'absent' ? 'অনুপস্থিত' : 'বিলম্ব'} নেই!</div>`;
        return;
    }

    box.innerHTML = list.map(w => `
        <div class="dash-list-item" onclick="openIndividualMonthlyAttModal('${w.card_no}', '${curMonth}')">
            <div>
                <strong style="color:#0f172a;">${w.name}</strong>
                <div style="font-size:11px; color:#64748b;">ID: ${w.card_no} • ${w.section}</div>
            </div>
            <span style="background:${currentDashWatchMode === 'absent' ? '#fee2e2' : '#fef3c7'}; color:${currentDashWatchMode === 'absent' ? '#b91c1c' : '#92400e'}; padding:2px 8px; border-radius:6px; font-weight:700; font-size:11px; white-space:nowrap;">
                ${currentDashWatchMode === 'absent' ? 'অনুপস্থিত' : (w.in_time || 'বিলম্ব')}
            </span>
        </div>
    `).join('');
}

function renderDashboardTopOt(list, curMonth) {
    const box = document.getElementById('dashTopOtBody');
    if (!box) return;
    if (!list.length) {
        box.innerHTML = `<div style="padding:18px; text-align:center; color:#64748b; font-size:12.5px;">চলতি মাসে এখনো কোনো ওটি রেকর্ড হয়নি।</div>`;
        return;
    }
    box.innerHTML = list.map((w, i) => `
        <div class="dash-list-item" onclick="openIndividualMonthlyAttModal('${w.card_no}', '${curMonth}')">
            <div>
                <strong style="color:#0f172a;">${i + 1}. ${w.name}</strong>
                <div style="font-size:11px; color:#64748b;">ID: ${w.card_no} • ${w.section}</div>
            </div>
            <div style="text-align:right; white-space:nowrap;">
                <div style="color:#c2410c; font-weight:800;">⚡ ${w.ot_hours} ঘণ্টা</div>
                <div style="font-size:10.5px; color:#92400e; font-weight:600;">৳ ${Math.round(w.ot_amount || 0).toLocaleString()}</div>
            </div>
        </div>
    `).join('');
}

function renderDashboardAlerts(alerts) {
    const box = document.getElementById('dashAlertsBody');
    if (!box) return;
    let html = '';

    (alerts.pending_transfer_ids || []).forEach(pid => {
        html += `
            <div class="dash-list-item" style="background:#fefce8; border-color:#fde047;" onclick="dashGoDailyAtt('')">
                <div><strong style="color:#854d0e;">⏳ মেশিনে ID পাঠানোর অপেক্ষায়: ${pid}</strong><div style="font-size:11px; color:#a16207;">অনলাইন হলেই অটো ট্রান্সফার হবে</div></div>
                <span style="font-size:11px; font-weight:700; color:#854d0e;">চেক →</span>
            </div>
        `;
    });

    (alerts.unmatched_pins || []).forEach(u => {
        html += `
            <div class="dash-list-item" style="background:#fef2f2; border-color:#fecaca;" onclick="openEmployeeModal()">
                <div><strong style="color:#b91c1c;">🔌 মেশিনে অমিল ID: ${u.pin}</strong><div style="font-size:11px; color:#991b1b;">১৪ দিনে ${u.punch_count} পাঞ্চ (সর্বশেষ: ${u.latest_punch}) — HR ফাইলে নেই</div></div>
                <span style="font-size:11px; font-weight:700; color:#b91c1c;">দেখুন →</span>
            </div>
        `;
    });

    (alerts.missing_photo || []).forEach(m => {
        html += `
            <div class="dash-list-item" onclick="dashOpenEmployeeFile(${m.db_id})">
                <div><strong style="color:#0f172a;">🖼️ ছবি বাকি: ${m.name} (${m.emp_id})</strong><div style="font-size:11px; color:#64748b;">${m.section} — ক্লিক করে ছবি আপলোড করুন</div></div>
                <span style="font-size:11px; font-weight:700; color:#2563eb;">ফাইল →</span>
            </div>
        `;
    });

    (alerts.missing_info || []).slice(0, 6).forEach(m => {
        html += `
            <div class="dash-list-item" onclick="dashOpenEmployeeFile(${m.db_id})">
                <div><strong style="color:#0f172a;">📄 তথ্য/NID বাকি: ${m.name} (${m.emp_id})</strong><div style="font-size:11px; color:#64748b;">${m.section} — ক্লিক করে ফরম ০১ আপডেট করুন</div></div>
                <span style="font-size:11px; font-weight:700; color:#2563eb;">এডিট →</span>
            </div>
        `;
    });

    if (!html) {
        html = `<div style="padding:20px; text-align:center; color:#15803d; font-weight:700;">✅ কোনো পেন্ডিং অ্যালার্ট নেই — সবকিছু পরিচ্ছন্ন!</div>`;
    }
    box.innerHTML = html;
}

// --- 1-CLICK DASHBOARD NAVIGATION JUMP HELPERS ---

async function dashGoDailyAtt(statusFilter, sectionFilter, shiftFilter) {
    switchTab(15);
    switchAttSubTab('daily');
    const dateInput = document.getElementById('dailyAttDateInput');
    if (dateInput) dateInput.value = '';
    await loadDailyAttendance('');
    const stSel = document.getElementById('dailyAttStatusFilter');
    const secSel = document.getElementById('dailyAttSectionFilter');
    const shSel = document.getElementById('dailyAttShiftFilter');
    if (stSel) stSel.value = statusFilter || '';
    if (secSel) secSel.value = sectionFilter || '';
    if (shSel) shSel.value = shiftFilter || '';
    filterDailyAttendanceTable();
}

async function dashGoDailyAttDate(dateStr) {
    switchTab(15);
    switchAttSubTab('daily');
    const dateInput = document.getElementById('dailyAttDateInput');
    if (dateInput && dateStr) dateInput.value = dateStr;
    await loadDailyAttendance(dateStr);
}

async function dashGoMonthlyAtt(sectionFilter) {
    switchTab(15);
    switchAttSubTab('monthly');
    if (sectionFilter) {
        setTimeout(() => {
            const secSel = document.getElementById('monthlyAttSectionFilter');
            if (secSel) {
                secSel.value = sectionFilter;
                filterMonthlyAttendanceTable();
            }
        }, 450);
    }
}

async function dashGoMonthlyOT(sectionFilter) {
    switchTab(15);
    switchAttSubTab('ot');
    if (sectionFilter) {
        setTimeout(() => {
            const secSel = document.getElementById('otSubSectionFilter');
            if (secSel) {
                secSel.value = sectionFilter;
                filterMonthlyOtSubtotalTable();
            }
        }, 550);
    }
}

function dashGoPayrollSub(subTab) {
    switchMainModule('salary');
    setTimeout(() => {
        if (typeof switchPayrollSubTab === 'function') {
            switchPayrollSubTab(subTab);
        }
    }, 150);
}

function dashGoLiveMtdSalary() {
    switchMainModule('salary');
    setTimeout(() => {
        if (typeof switchPayrollSubTab === 'function') {
            switchPayrollSubTab('live_mtd');
        }
    }, 120);
}

function dashOpenEmployeeFile(dbId) {
    const emp = (allEmployees || []).find(e => e.id === dbId);
    if (emp) {
        loadEmployee(emp);
        switchTab(0);
    } else {
        openEmployeeModal();
    }
}

async function dashOpenManualAtt() {
    switchTab(15);
    switchAttSubTab('daily');
    await loadDailyAttendance('');
    if (typeof openManualAttModal === 'function') {
        openManualAttModal();
    }
}

async function dashSyncNow() {
    const pill = document.getElementById('dashDevicePill');
    if (pill) pill.innerText = '⏳ লাইভ সিঙ্ক হচ্ছে...';
    try {
        const res = await fetch('/api/sync-zk-device', { method: 'POST' });
        const data = await res.json();
        alert(data.success ? `✅ ${data.message}` : `⚠️ ${data.message}`);
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
    loadDashboard(true);
}

async function dashPublishToOnline() {
    const btn = document.getElementById('btnDashPublishOnline');
    const orig = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ অনলাইনে যাচ্ছে...';
    }
    try {
        const res = await fetch('/api/publish-to-online', { method: 'POST' });
        const data = await res.json();
        alert(data.success ? `✅ ${data.message}` : `⚠️ ${data.message}`);
    } catch (e) {
        alert('❌ অনলাইন আপডেট করতে সমস্যা হয়েছে।');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = orig;
        }
    }
    loadDashboard(true);
}


// Spreadsheet Enter key navigation
document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && e.target && e.target.classList.contains('excel-cell-input') && e.target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        const inputs = Array.from(document.querySelectorAll('.excel-cell-input:not([readonly])'));
        const idx = inputs.indexOf(e.target);
        if (idx !== -1 && idx < inputs.length - 1) {
            inputs[idx + 1].focus();
        }
    }
});

// =====================================================================
// CENTRALIZED LEAVE MANAGEMENT HUB (TAB 19) — AUTO-SYNC WITH FORM 08 & DASHBOARD
// =====================================================================

let _lmData = null;
let _lmActiveSubTab = 'today';
let _lmSelectedEmpEnt = null;

function updateLeaveNavBadges(onLeaveCnt, pendingCnt) {
    const topPill = document.getElementById('topLeaveBadgePill');
    const sideBadge = document.getElementById('sideLeaveBadge');
    if (topPill) {
        if (pendingCnt > 0) {
            topPill.style.background = '#fef3c7';
            topPill.style.color = '#b45309';
            topPill.style.borderColor = '#fde68a';
            topPill.innerText = `ছুটি: ${toBnNum(onLeaveCnt)} • ⏳ ${toBnNum(pendingCnt)}`;
        } else {
            topPill.style.background = '#e0f2fe';
            topPill.style.color = '#0369a1';
            topPill.style.borderColor = '#bae6fd';
            topPill.innerText = `ছুটি: ${toBnNum(onLeaveCnt)}`;
        }
    }
    if (sideBadge) {
        sideBadge.style.background = pendingCnt > 0 ? '#d97706' : '#0891b2';
        sideBadge.innerText = pendingCnt > 0 ? `${toBnNum(onLeaveCnt)} (+${toBnNum(pendingCnt)})` : toBnNum(onLeaveCnt);
    }
}

async function refreshLeaveBadgesSilent() {
    try {
        const res = await fetch('/api/leave-management/summary');
        const data = await res.json();
        if (data && data.success && data.counts) {
            updateLeaveNavBadges(data.counts.on_leave_today || 0, data.counts.pending || 0);
        }
    } catch (e) {}
}

function toggleLmQuickEntry() {
    const card = document.getElementById('lmQuickEntryCard');
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const sel = document.getElementById('lmEmpSelect');
    if (sel) sel.focus();
}

function _populateLmEmployeeDropdown() {
    const sel = document.getElementById('lmEmpSelect');
    if (!sel) return;
    const prev = sel.value;
    const list = (typeof allEmployees !== 'undefined' && Array.isArray(allEmployees)) ? allEmployees : [];
    sel.innerHTML = '<option value="">-- কর্মী নির্বাচন করুন --</option>' + list.map(e => {
        const eid = e.emp_id_en || e.id;
        const name = e.name_bn || e.name_en || '';
        const sec = e.section_en || e.section_bn || '';
        return `<option value="${eid}" data-dbid="${e.id}">${eid} — ${name} (${sec})</option>`;
    }).join('');
    if (prev) sel.value = prev;
}

function _initLmDefaultDates() {
    const todayIso = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
    const refIn = document.getElementById('lmRefDateInput');
    if (refIn && !refIn.value) refIn.value = todayIso;
    const fIn = document.getElementById('lmFromDate');
    const tIn = document.getElementById('lmToDate');
    if (fIn && !fIn.value) fIn.value = todayIso;
    if (tIn && !tIn.value) tIn.value = todayIso;
}

function _getEmpPhotoById(empDbId, empIdEn) {
    if (!Array.isArray(allEmployees)) return '';
    const found = allEmployees.find(e => (empDbId && e.id === empDbId) || (empIdEn && String(e.emp_id_en) === String(empIdEn)));
    return (found && found.worker_photo) ? found.worker_photo : '';
}

function openEmpForm16ByAppId(appId, empDbId) {
    let rec = null;
    if (_lmData) {
        const pools = [_lmData.on_leave_today || [], _lmData.pending_list || [], _lmData.upcoming_list || [], _lmData.applications || []];
        for (const arr of pools) {
            rec = arr.find(x => (appId && x.id === appId) || (!appId && empDbId && x.emp_db_id === empDbId));
            if (rec) break;
        }
    }
    if (rec) {
        openEmpForm16FromHub(rec.emp_db_id || empDbId, {
            type: rec.leave_type,
            breakdown: rec.breakdown || null,
            from: rec.from_date,
            to: rec.to_date,
            days: rec.days,
            reason: rec.reason || '',
            address: rec.leave_address || ''
        });
    } else if (empDbId) {
        openEmpForm16FromHub(empDbId, null);
    }
}

async function loadLeaveManagement(forceRefresh = false, _retryCount = 0) {
    _initLmDefaultDates();
    if ((!allEmployees || !allEmployees.length) && typeof fetchEmployees === 'function') {
        try { await fetchEmployees(); } catch (e) {}
    }
    _populateLmEmployeeDropdown();

    const refDate = document.getElementById('lmRefDateInput')?.value || '';
    const qs = `?date=${encodeURIComponent(refDate)}&_t=${Date.now()}`;
    const todayBox = document.getElementById('lmTodayContainer');
    if (todayBox && (!_lmData || forceRefresh)) {
        todayBox.innerHTML = `<div style="padding:20px; color:#0e7490; text-align:center; font-weight:600;">⏳ আজকের ছুটির তালিকা লোড হচ্ছে...</div>`;
    }
    try {
        const res = await fetch(`/api/leave-management/summary${qs}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data || !data.success) throw new Error(data?.message || 'API error');
        _lmData = data;

        const c = data.counts || {};
        const bt = data.on_leave_by_type || {};
        const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };

        setTxt('lmKpiToday', `${toBnNum(c.on_leave_today || 0)} জন`);
        setTxt('lmKpiTodaySub', `CL: ${toBnNum(bt.CL || 0)} • SL: ${toBnNum(bt.SL || 0)} • EL: ${toBnNum(bt.EL || 0)} • ML: ${toBnNum(bt.ML || 0)}`);
        setTxt('lmKpiPending', `${toBnNum(c.pending || 0)} টি`);
        setTxt('lmKpiUpcoming', `${toBnNum(c.upcoming || 0)} টি`);
        setTxt('lmKpiMonthApproved', `${toBnNum(c.approved_this_month || 0)} টি`);
        setTxt('lmKpiTotalSub', `মোট আবেদন রেকর্ড: ${toBnNum(c.total_applications || 0)} টি`);
        setTxt('lmTodayDateHeading', data.ref_date_bn || data.ref_date || '');

        setTxt('lmCntToday', toBnNum(c.on_leave_today || 0));
        setTxt('lmCntPending', toBnNum(c.pending || 0));
        setTxt('lmCntUpcoming', toBnNum(c.upcoming || 0));
        setTxt('lmCntHistory', toBnNum((data.applications || []).length));

        updateLeaveNavBadges(c.on_leave_today || 0, c.pending || 0);

        renderLmTodayTable();
        renderLmPendingTable();
        renderLmUpcomingTable();
        renderLmHistoryTable();
        loadHolidays(true);
    } catch (e) {
        console.error('Leave Management load error:', e);
        if (_retryCount < 1) {
            setTimeout(() => loadLeaveManagement(true, _retryCount + 1), 1000);
            return;
        }
        if (todayBox) {
            todayBox.innerHTML = `
                <div style="padding:22px; text-align:center; color:#b91c1c; font-weight:600; font-size:13px;">
                    ⚠️ সার্ভার থেকে ছুটির তালিকা লোড করা যায়নি (${e.message || 'কানেকশন সমস্যা'})।<br>
                    <button type="button" class="dash-link-btn" style="margin-top:10px; background:#0891b2; color:white; border-color:#0891b2;" onclick="loadLeaveManagement(true)">🔄 পুনরায় চেষ্টা করুন</button>
                </div>
            `;
        }
    }
}

function switchLmSubTab(tabKey) {
    _lmActiveSubTab = tabKey;
    const map = {
        today: ['lmTabBtnToday', 'lmViewToday'],
        pending: ['lmTabBtnPending', 'lmViewPending'],
        upcoming: ['lmTabBtnUpcoming', 'lmViewUpcoming'],
        history: ['lmTabBtnHistory', 'lmViewHistory'],
        holidays: ['lmTabBtnHolidays', 'lmViewHolidays']
    };
    Object.keys(map).forEach(k => {
        const [btnId, viewId] = map[k];
        const btn = document.getElementById(btnId);
        const view = document.getElementById(viewId);
        if (btn) btn.classList.toggle('active', k === tabKey);
        if (view) view.style.display = (k === tabKey) ? 'block' : 'none';
    });
    if (tabKey === 'holidays') {
        loadHolidays();
    }
}

function openHolidayCalendarTab() {
    switchMainModule('leave');
    setTimeout(() => switchLmSubTab('holidays'), 80);
}

let _holidaysData = [];

function _initHolidayDefaultDates() {
    const todayIso = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
    const f = document.getElementById('holFromDate');
    const t = document.getElementById('holToDate');
    if (f && !f.value) f.value = todayIso;
    if (t && !t.value) t.value = todayIso;
}

function onHolDateChange() {
    const f = document.getElementById('holFromDate')?.value || '';
    const t = document.getElementById('holToDate');
    if (f && t && (!t.value || t.value < f)) {
        t.value = f;
    }
}

async function loadHolidays(silentCountOnly = false) {
    _initHolidayDefaultDates();
    const yr = document.getElementById('holFilterYear')?.value || '2026';
    const cat = document.getElementById('holFilterCat')?.value || 'all';
    try {
        const res = await fetch(`/api/holidays?year=${encodeURIComponent(yr)}&category=${encodeURIComponent(cat)}&_t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        if (!data || !data.success) return;
        _holidaysData = data.holidays || [];
        const c = data.counts || {};
        const cntEl = document.getElementById('lmCntHolidays');
        if (cntEl) cntEl.innerText = toBnNum(c.active ?? _holidaysData.length);
        if (silentCountOnly && _lmActiveSubTab !== 'holidays') return;

        const strip = document.getElementById('holSummaryStrip');
        if (strip) {
            strip.innerHTML = `
                <span class="dash-mini-chip" style="background:#f3e8ff; color:#6d28d9;">🎉 সক্রিয় হলিডে: <strong>${toBnNum(c.active || 0)} দিন</strong></span>
                <span class="dash-mini-chip" style="background:#dbeafe; color:#1d4ed8;">🏛️ সরকারি / গার্মেন্টস: <strong>${toBnNum(c.govt || 0)} দিন</strong></span>
                <span class="dash-mini-chip" style="background:#ffedd5; color:#c2410c;">🏭 ফ্যাক্টরি / ম্যানুয়াল: <strong>${toBnNum(c.factory || 0)} দিন</strong></span>
                <span class="dash-mini-chip" style="background:#dcfce7; color:#15803d;">📅 আসন্ন ছুটি: <strong>${toBnNum(c.upcoming || 0)} দিন</strong></span>
            `;
        }

        const box = document.getElementById('holTableContainer');
        if (!box) return;
        if (!_holidaysData.length) {
            box.innerHTML = `<div style="padding:24px; text-align:center; color:#64748b; font-size:13px;">এই ফিল্টারে কোনো হলিডে পাওয়া যায়নি। উপর থেকে নতুন ছুটি যোগ করুন বা “🏛️ সরকারি ছুটি লোড” বাটনে ক্লিক করুন।</div>`;
            return;
        }

        box.innerHTML = `
            <table class="dash-table">
                <thead>
                    <tr>
                        <th>ক্রমিক</th>
                        <th>তারিখ</th>
                        <th>বার</th>
                        <th style="text-align:left;">ছুটির নাম ও বিবরণ</th>
                        <th>ধরন</th>
                        <th>সার্ভার স্ট্যাটাস</th>
                        <th>অ্যাকশন</th>
                    </tr>
                </thead>
                <tbody>
                    ${_holidaysData.map((h, i) => {
                        const catBadge = h.category === 'factory'
                            ? `<span class="lm-badge" style="background:#ffedd5; color:#c2410c; border:1px solid #fdba74;">🏭 ফ্যাক্টরি / ম্যানুয়াল</span>`
                            : `<span class="lm-badge" style="background:#dbeafe; color:#1d4ed8; border:1px solid #93c5fd;">🏛️ সরকারি / গার্মেন্টস</span>`;
                        const stBadge = h.is_active
                            ? `<span class="lm-badge lm-badge-approved">✅ চালু (হলিডে)</span>`
                            : `<span class="lm-badge lm-badge-cancelled">⏸️ বন্ধ (কার্যদিবস)</span>`;
                        const rowStyle = h.is_today
                            ? 'background:#f3e8ff; font-weight:700;'
                            : (!h.is_active ? 'opacity:0.65; background:#f8fafc;' : '');
                        return `
                            <tr style="${rowStyle}">
                                <td>${toBnNum(i + 1)}</td>
                                <td style="font-weight:800; color:#0f172a; white-space:nowrap;">${h.date_bn}${h.is_today ? ' <span style="color:#6d28d9;">(আজ)</span>' : ''}</td>
                                <td style="${h.is_friday ? 'color:#b45309; font-weight:700;' : ''}">${h.weekday_bn}</td>
                                <td style="text-align:left;">
                                    <strong style="color:#0f172a;">${h.title_bn}</strong>
                                    ${h.notes ? `<div style="font-size:11px; color:#64748b;">${h.notes}</div>` : ''}
                                </td>
                                <td>${catBadge}</td>
                                <td>${stBadge}</td>
                                <td style="white-space:nowrap;">
                                    <button type="button" class="dash-link-btn" onclick="toggleHolidayActive(${h.id}, ${h.is_active ? 'false' : 'true'})" title="হলিডে চালু বা বন্ধ করুন">
                                        ${h.is_active ? '⏸️ বন্ধ করুন' : '✅ চালু করুন'}
                                    </button>
                                    <button type="button" class="dash-link-btn" onclick="editHolidayById(${h.id})" title="ছুটির নাম এডিট করুন">✏️</button>
                                    <button type="button" class="dash-link-btn" style="background:#fee2e2; border-color:#fca5a5; color:#b91c1c;" onclick="deleteHoliday(${h.id})" title="হলিডে মুছুন">🗑️</button>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    } catch (e) {
        console.error('Holiday load error:', e);
    }
}

async function submitNewHoliday() {
    const category = document.getElementById('holCategorySelect')?.value || 'factory';
    const from_date = (document.getElementById('holFromDate')?.value || '').trim();
    const to_date = (document.getElementById('holToDate')?.value || from_date).trim();
    const title_bn = (document.getElementById('holTitleBn')?.value || '').trim();
    const notes = (document.getElementById('holNotes')?.value || '').trim();

    if (!from_date || !title_bn) {
        alert('⚠️ অনুগ্রহ করে ছুটির তারিখ এবং ছুটির নাম লিখুন।');
        return;
    }

    try {
        const res = await fetch('/api/holidays', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ from_date, to_date, title_bn, category, notes })
        });
        const data = await res.json();
        if (data.success) {
            const tEl = document.getElementById('holTitleBn');
            const nEl = document.getElementById('holNotes');
            if (tEl) tEl.value = '';
            if (nEl) nEl.value = '';
            const yrSel = document.getElementById('holFilterYear');
            const addedYr = from_date.slice(0, 4);
            if (yrSel && yrSel.value !== 'all' && yrSel.value !== addedYr) {
                yrSel.value = 'all';
            }
            alert(data.message);
            await loadHolidays();
        } else {
            alert(`⚠️ ${data.message || 'যোগ করা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function toggleHolidayActive(hid, newActive) {
    try {
        const res = await fetch(`/api/holidays/${hid}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_active: newActive })
        });
        const data = await res.json();
        if (data.success) {
            await loadHolidays();
        } else {
            alert(`⚠️ ${data.message || 'আপডেট করা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function editHolidayById(hid) {
    const h = _holidaysData.find(x => x.id === hid);
    if (!h) return;
    const newTitle = prompt('ছুটির নতুন নাম লিখুন:', h.title_bn);
    if (newTitle === null || !newTitle.trim()) return;
    const newNotes = prompt('মন্তব্য / নোট (ঐচ্ছিক):', h.notes || '');
    if (newNotes === null) return;
    try {
        const res = await fetch(`/api/holidays/${hid}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title_bn: newTitle.trim(), notes: newNotes.trim() })
        });
        const data = await res.json();
        if (data.success) {
            await loadHolidays();
        } else {
            alert(`⚠️ ${data.message || 'আপডেট করা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function deleteHoliday(hid) {
    const h = _holidaysData.find(x => x.id === hid);
    if (!confirm(`"${h ? h.title_bn : 'এই হলিডে'}" মুছে ফেলতে চান? মুছে ফেললে ওই দিনটি সাধারণ কার্যদিবস হিসেবে গণ্য হবে।`)) return;
    try {
        const res = await fetch(`/api/holidays/${hid}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success) {
            alert(data.message);
            await loadHolidays();
        } else {
            alert(`⚠️ ${data.message || 'মুছা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function seedBdGarmentsHolidays() {
    const yrSel = document.getElementById('holFilterYear')?.value || '2026';
    const targetYr = (yrSel === 'all') ? 2026 : parseInt(yrSel, 10);
    try {
        const res = await fetch('/api/holidays/seed-bd-garments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ year: targetYr })
        });
        const data = await res.json();
        alert(data.message || 'সম্পন্ন হয়েছে।');
        await loadHolidays();
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

function _lmTypeBadge(t, breakdown) {
    const names = { CL: 'CL (নৈমিত্তিক)', SL: 'SL (অসুস্থতা)', EL: 'EL (অর্জিত)', ML: 'ML (মাতৃত্ব)' };
    const clsMap = { CL: 'lm-badge-cl', SL: 'lm-badge-sl', EL: 'lm-badge-el', ML: 'lm-badge-ml' };
    if (breakdown && typeof breakdown === 'object' && Object.keys(breakdown).length > 1) {
        return Object.entries(breakdown).filter(([, v]) => Number(v) > 0).map(([k, v]) => {
            const ku = String(k).toUpperCase();
            return `<span class="lm-badge ${clsMap[ku] || 'lm-badge-cl'}" style="margin:1px 2px;">${ku}: ${toBnNum(v)} দিন</span>`;
        }).join(' ');
    }
    const raw = String(t || 'CL').toUpperCase();
    if (raw.includes('+')) {
        return raw.split('+').map(k => `<span class="lm-badge ${clsMap[k] || 'lm-badge-cl'}" style="margin:1px 2px;">${k}</span>`).join(' ');
    }
    return `<span class="lm-badge ${clsMap[raw] || 'lm-badge-cl'}">${names[raw] || raw}</span>`;
}

function _lmStatusBadge(st) {
    const map = {
        Approved: ['lm-badge-approved', '✅ অনুমোদিত'],
        Pending: ['lm-badge-pending', '⏳ পেন্ডিং'],
        Rejected: ['lm-badge-rejected', '❌ প্রত্যাখ্যাত'],
        Cancelled: ['lm-badge-cancelled', '↩️ বাতিল']
    };
    const [cls, lbl] = map[st] || ['lm-badge-cancelled', st];
    return `<span class="lm-badge ${cls}">${lbl}</span>`;
}

function renderLmTodayTable() {
    const box = document.getElementById('lmTodayContainer');
    if (!box || !_lmData) return;
    const list = _lmData.on_leave_today || [];
    if (!list.length) {
        box.innerHTML = `<div style="padding:26px; text-align:center; color:#0e7490; font-weight:600; font-size:13.5px;">🏖️ এই তারিখে (${_lmData.ref_date_bn || ''}) কোনো কর্মী অনুমোদিত ছুটিতে নেই।</div>`;
        return;
    }
    box.innerHTML = `
        <table class="dash-table">
            <thead>
                <tr>
                    <th style="text-align:left;">কর্মী ও আইডি</th>
                    <th>সেকশন</th>
                    <th>ছুটির ধরন</th>
                    <th>ছুটির তারিখ</th>
                    <th>মোট দিন</th>
                    <th>কাজে ফিরবেন</th>
                    <th style="text-align:left;">কারণ</th>
                    <th>অ্যাকশন</th>
                </tr>
            </thead>
            <tbody>
                ${list.map(w => {
                    const photo = w.worker_photo || _getEmpPhotoById(w.emp_db_id, w.emp_id_en);
                    return `
                    <tr>
                        <td style="text-align:left;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                ${photo ? `<img src="${photo}" style="width:30px; height:30px; border-radius:50%; object-fit:cover; border:1px solid #cbd5e1;">` : `<span style="width:30px; height:30px; border-radius:50%; background:#e2e8f0; display:inline-flex; align-items:center; justify-content:center; font-size:13px;">👤</span>`}
                                <div>
                                    <strong style="color:#0f172a;">${w.name_bn || w.name_en}</strong>
                                    <div style="font-size:11px; color:#64748b;">ID: ${w.emp_id_en} • ${w.designation_bn || ''}</div>
                                </div>
                            </div>
                        </td>
                        <td>${w.section_en || '-'}</td>
                        <td>${_lmTypeBadge(w.leave_type, w.breakdown)}</td>
                        <td style="font-weight:700; color:#0f172a;">${w.date_range_bn}</td>
                        <td><strong>${toBnNum(w.days)} দিন</strong></td>
                        <td style="color:#15803d; font-weight:700;">${w.return_date_bn || '-'}</td>
                        <td style="text-align:left; max-width:200px;">${w.reason || '-'}</td>
                        <td style="white-space:nowrap;">
                            <button type="button" class="dash-link-btn" onclick="openEmpLeaveRegisterFromHub(${w.emp_db_id})" title="ফর্ম ০৮ ছুটি রেজিস্টার দেখুন">📋 রেজিস্টার</button>
                            <button type="button" class="dash-link-btn" onclick="openEmpForm16ByAppId(${w.id || 0}, ${w.emp_db_id || 0})" title="ফর্ম ১৬ প্রিন্ট করুন">📝 ফর্ম ১৬</button>
                            ${w.id ? `<button type="button" class="dash-link-btn" style="background:#fee2e2; border-color:#fca5a5; color:#b91c1c;" onclick="decideLeaveApplication(${w.id}, 'cancel')" title="ছুটি বাতিল করে ব্যালেন্স ফেরত দিন">↩️ বাতিল</button>` : ''}
                        </td>
                    </tr>
                `;
                }).join('')}
            </tbody>
        </table>
    `;
}

function renderLmPendingTable() {
    const box = document.getElementById('lmPendingContainer');
    if (!box || !_lmData) return;
    const list = _lmData.pending_list || [];
    if (!list.length) {
        box.innerHTML = `<div style="padding:26px; text-align:center; color:#15803d; font-weight:600; font-size:13.5px;">✅ অনুমোদনের অপেক্ষায় কোনো পেন্ডিং ছুটির আবেদন নেই।</div>`;
        return;
    }
    box.innerHTML = `
        <table class="dash-table">
            <thead>
                <tr>
                    <th style="text-align:left;">আবেদনকারী</th>
                    <th>ছুটির ধরন</th>
                    <th>তারিখ ও দিন</th>
                    <th>অবশিষ্ট ব্যালেন্স (শ্রম আইন)</th>
                    <th style="text-align:left;">কারণ</th>
                    <th>অনুমোদন অ্যাকশন</th>
                </tr>
            </thead>
            <tbody>
                ${list.map(w => {
                    const b = w.balance || {};
                    const remVal = b[w.leave_type];
                    const overWarn = (remVal !== undefined && w.days > remVal) ? `<div style="color:#b91c1c; font-size:10.5px; font-weight:700;">⚠️ ব্যালেন্সের চেয়ে বেশি!</div>` : '';
                    return `
                        <tr>
                            <td style="text-align:left;">
                                <strong style="color:#0f172a;">${w.name_bn || w.name_en}</strong>
                                <div style="font-size:11px; color:#64748b;">ID: ${w.emp_id_en} • ${w.section_en || ''}</div>
                            </td>
                            <td>${_lmTypeBadge(w.leave_type, w.breakdown)}</td>
                            <td><strong>${w.date_range_bn}</strong><div style="font-size:11px; color:#475569;">মোট ${toBnNum(w.days)} দিন</div></td>
                            <td>
                                <span style="font-size:11.5px; color:#1e3a8a; font-weight:700;">
                                    CL: ${toBnNum(b.CL ?? '-')} • SL: ${toBnNum(b.SL ?? '-')} • EL: ${toBnNum(b.EL ?? '-')}
                                </span>
                                ${overWarn}
                            </td>
                            <td style="text-align:left; max-width:200px;">${w.reason || '-'}</td>
                            <td style="white-space:nowrap;">
                                <button type="button" class="btn btn-sm" onclick="decideLeaveApplication(${w.id}, 'approve')" style="background:#16a34a; color:white; border:none; padding:5px 10px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;">✅ অনুমোদন (রেজিস্টারে যোগ)</button>
                                <button type="button" class="btn btn-sm" onclick="decideLeaveApplication(${w.id}, 'reject')" style="background:#dc2626; color:white; border:none; padding:5px 9px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer; margin-left:4px;">❌ প্রত্যাখ্যান</button>
                                <button type="button" class="dash-link-btn" style="margin-left:4px;" onclick="openEmpForm16ByAppId(${w.id || 0}, ${w.emp_db_id || 0})">📝 ফর্ম ১৬</button>
                            </td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
}

function renderLmUpcomingTable() {
    const box = document.getElementById('lmUpcomingContainer');
    if (!box || !_lmData) return;
    const list = _lmData.upcoming_list || [];
    if (!list.length) {
        box.innerHTML = `<div style="padding:26px; text-align:center; color:#64748b; font-size:13px;">📅 সামনে কোনো অনুমোদিত ছুটি নেই।</div>`;
        return;
    }
    box.innerHTML = `
        <table class="dash-table">
            <thead>
                <tr>
                    <th style="text-align:left;">কর্মী ও আইডি</th>
                    <th>সেকশন</th>
                    <th>ছুটির ধরন</th>
                    <th>তারিখ</th>
                    <th>দিন</th>
                    <th style="text-align:left;">কারণ</th>
                    <th>অ্যাকশন</th>
                </tr>
            </thead>
            <tbody>
                ${list.map(w => `
                    <tr>
                        <td style="text-align:left;"><strong>${w.name_bn || w.name_en}</strong> <span style="font-size:11px; color:#64748b;">(ID: ${w.emp_id_en})</span></td>
                        <td>${w.section_en || '-'}</td>
                        <td>${_lmTypeBadge(w.leave_type, w.breakdown)}</td>
                        <td style="font-weight:700;">${w.date_range_bn}</td>
                        <td><strong>${toBnNum(w.days)} দিন</strong></td>
                        <td style="text-align:left;">${w.reason || '-'}</td>
                        <td style="white-space:nowrap;">
                            <button type="button" class="dash-link-btn" onclick="openEmpLeaveRegisterFromHub(${w.emp_db_id})">📋 রেজিস্টার</button>
                            <button type="button" class="dash-link-btn" style="background:#fee2e2; border-color:#fca5a5; color:#b91c1c;" onclick="decideLeaveApplication(${w.id}, 'cancel')">↩️ বাতিল</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function renderLmHistoryTable() {
    const box = document.getElementById('lmHistoryContainer');
    if (!box || !_lmData) return;
    const q = (document.getElementById('lmFilterSearch')?.value || '').trim().toLowerCase();
    const stF = document.getElementById('lmFilterStatus')?.value || 'all';
    const tyF = document.getElementById('lmFilterType')?.value || 'all';
    const moF = document.getElementById('lmFilterMonth')?.value || '';

    const filtered = (_lmData.applications || []).filter(w => {
        if (stF !== 'all' && w.status !== stF) return false;
        if (tyF !== 'all' && !String(w.leave_type || '').toUpperCase().split('+').includes(tyF.toUpperCase())) return false;
        if (moF && !(String(w.from_date || '').startsWith(moF) || String(w.to_date || '').startsWith(moF))) return false;
        if (q) {
            const hay = `${w.emp_id_en} ${w.name_bn} ${w.name_en} ${w.section_en} ${w.reason}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    if (!filtered.length) {
        box.innerHTML = `<div style="padding:24px; text-align:center; color:#64748b; font-size:13px;">কোনো ছুটির রেকর্ড পাওয়া যায়নি।</div>`;
        return;
    }

    box.innerHTML = `
        <table class="dash-table">
            <thead>
                <tr>
                    <th style="text-align:left;">কর্মী ও আইডি</th>
                    <th>ধরন</th>
                    <th>তারিখ ও দিন</th>
                    <th style="text-align:left;">কারণ</th>
                    <th>স্ট্যাটাস</th>
                    <th>অ্যাকশন</th>
                </tr>
            </thead>
            <tbody>
                ${filtered.map(w => `
                    <tr>
                        <td style="text-align:left;">
                            <strong>${w.name_bn || w.name_en}</strong>
                            <div style="font-size:11px; color:#64748b;">ID: ${w.emp_id_en} • ${w.section_en || ''}</div>
                        </td>
                        <td>${_lmTypeBadge(w.leave_type, w.breakdown)}</td>
                        <td><strong>${w.date_range_bn}</strong> (${toBnNum(w.days)} দিন)</td>
                        <td style="text-align:left; max-width:210px;">${w.reason || '-'}${w.reject_reason ? `<div style="font-size:10.5px; color:#b91c1c;">মন্তব্য: ${w.reject_reason}</div>` : ''}</td>
                        <td>${_lmStatusBadge(w.status)}</td>
                        <td style="white-space:nowrap;">
                            ${w.status === 'Pending' ? `<button type="button" class="dash-link-btn" style="background:#dcfce7; border-color:#86efac; color:#15803d;" onclick="decideLeaveApplication(${w.id}, 'approve')">✅ অনুমোদন</button>` : ''}
                            ${w.status === 'Approved' ? `<button type="button" class="dash-link-btn" style="background:#fef3c7; border-color:#fcd34d; color:#92400e;" onclick="decideLeaveApplication(${w.id}, 'cancel')">↩️ বাতিল</button>` : ''}
                            <button type="button" class="dash-link-btn" onclick="openEmpLeaveRegisterFromHub(${w.emp_db_id})">📋 রেজিস্টার</button>
                            <button type="button" class="dash-link-btn" onclick="openEmpForm16ByAppId(${w.id || 0}, ${w.emp_db_id || 0})">📝 ফর্ম ১৬</button>
                            <button type="button" class="dash-link-btn" style="background:#fee2e2; border-color:#fca5a5; color:#b91c1c;" onclick="deleteLeaveApplication(${w.id})" title="স্থায়ীভাবে মুছুন">🗑️</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

async function onLmEmployeeChange() {
    const empId = (document.getElementById('lmEmpSelect')?.value || '').trim();
    const strip = document.getElementById('lmEmpBalanceStrip');
    _lmSelectedEmpEnt = null;
    if (!empId) {
        if (strip) strip.style.display = 'none';
        return;
    }
    const fromVal = document.getElementById('lmFromDate')?.value || '';
    const yr = fromVal ? parseInt(fromVal.slice(0, 4), 10) : new Date().getFullYear();
    try {
        const res = await fetch(`/api/employee-leave-entitlement?emp_id=${encodeURIComponent(empId)}&year=${yr}`);
        const data = await res.json();
        if (data.success && data.entitlement) {
            _lmSelectedEmpEnt = data.entitlement;
            const selOpt = document.getElementById('lmEmpSelect')?.selectedOptions?.[0];
            if (strip) strip.style.display = 'flex';
            const setT = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
            setT('lmBalEmpName', selOpt ? selOpt.textContent : empId);
            setT('lmBalCL', toBnNum(data.entitlement.cl_balance));
            setT('lmBalSL', toBnNum(data.entitlement.sl_balance));
            setT('lmBalEL', toBnNum(data.entitlement.el_balance));
            _checkLmBalanceWarning();
        }
    } catch (e) {}
}

function getLmSelectedTypesAndBreakdown() {
    const order = ['CL', 'SL', 'EL', 'ML'];
    const selected = order.filter(k => document.getElementById(`lmChk${k}`)?.checked);
    const totalDays = parseInt(document.getElementById('lmDays')?.value || '0', 10) || 1;
    const breakdown = {};
    if (selected.length === 1) {
        breakdown[selected[0]] = totalDays;
    } else if (selected.length > 1) {
        selected.forEach(k => {
            const v = parseInt(document.getElementById(`lmSplit${k}`)?.value || '0', 10) || 0;
            if (v > 0) breakdown[k] = v;
        });
    }
    const canonType = selected.join('+');
    const sumDays = selected.length > 1 ? Object.values(breakdown).reduce((a, b) => a + b, 0) : totalDays;
    return { selected, leaveType: canonType, breakdown, totalDays: sumDays };
}

function onLmTypeChecksChange(autoDistribute = true) {
    const order = ['CL', 'SL', 'EL', 'ML'];
    const selected = order.filter(k => document.getElementById(`lmChk${k}`)?.checked);
    const row = document.getElementById('lmSplitDaysRow');
    if (row) row.style.display = selected.length > 1 ? 'block' : 'none';
    order.forEach(k => {
        const w = document.getElementById(`lmSplitWrap${k}`);
        if (w) w.style.display = (selected.length > 1 && selected.includes(k)) ? 'inline-flex' : 'none';
    });
    if (selected.length > 1 && autoDistribute) {
        const tot = Math.max(selected.length, parseInt(document.getElementById('lmDays')?.value || '0', 10) || selected.length);
        let remaining = tot;
        selected.forEach((k, idx) => {
            const inp = document.getElementById(`lmSplit${k}`);
            if (!inp) return;
            if (idx === selected.length - 1) {
                inp.value = Math.max(1, remaining);
            } else {
                let share = Math.max(1, Math.floor(tot / selected.length));
                if (k === 'CL' && _lmSelectedEmpEnt && _lmSelectedEmpEnt.cl_balance > 0 && _lmSelectedEmpEnt.cl_balance < tot) {
                    share = Math.min(Math.floor(_lmSelectedEmpEnt.cl_balance), tot - (selected.length - 1 - idx));
                    share = Math.max(1, share);
                }
                inp.value = share;
                remaining -= share;
            }
        });
        _updateLmSplitSumBadge();
    }
    _checkLmBalanceWarning();
}

function _updateLmSplitSumBadge() {
    const order = ['CL', 'SL', 'EL', 'ML'];
    const selected = order.filter(k => document.getElementById(`lmChk${k}`)?.checked);
    const sum = selected.reduce((acc, k) => acc + (parseInt(document.getElementById(`lmSplit${k}`)?.value || '0', 10) || 0), 0);
    const badge = document.getElementById('lmSplitSumBadge');
    if (badge) badge.innerText = `মোট: ${toBnNum(sum)} দিন`;
    return sum;
}

function onLmSplitInputChange() {
    const sum = _updateLmSplitSumBadge();
    const dEl = document.getElementById('lmDays');
    if (dEl && sum > 0) dEl.value = sum;
    _checkLmBalanceWarning();
}

function onLmTotalDaysInput() {
    const order = ['CL', 'SL', 'EL', 'ML'];
    const selected = order.filter(k => document.getElementById(`lmChk${k}`)?.checked);
    if (selected.length > 1) {
        onLmTypeChecksChange(true);
    } else {
        _checkLmBalanceWarning();
    }
}

function onLmDateChange() {
    const f = document.getElementById('lmFromDate')?.value || '';
    const tEl = document.getElementById('lmToDate');
    const dEl = document.getElementById('lmDays');
    if (f && tEl && (!tEl.value || tEl.value < f)) {
        tEl.value = f;
    }
    if (f && tEl && tEl.value && dEl) {
        const d1 = new Date(f + 'T00:00:00');
        const d2 = new Date(tEl.value + 'T00:00:00');
        const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
        if (diff > 0) dEl.value = diff;
    }
    onLmTypeChecksChange(true);
}

function _checkLmBalanceWarning() {
    const warnEl = document.getElementById('lmBalWarning');
    if (!warnEl) return;
    if (!_lmSelectedEmpEnt) { warnEl.innerText = ''; return; }
    const { breakdown } = getLmSelectedTypesAndBreakdown();
    const warns = [];
    Object.entries(breakdown).forEach(([lt, reqDays]) => {
        let rem = null;
        if (lt === 'CL') rem = _lmSelectedEmpEnt.cl_balance;
        else if (lt === 'SL') rem = _lmSelectedEmpEnt.sl_balance;
        else if (lt === 'EL') rem = _lmSelectedEmpEnt.el_balance;
        if (rem !== null && reqDays > rem) {
            warns.push(`${lt} ব্যালেন্স ${toBnNum(rem)} দিন (আবেদন ${toBnNum(reqDays)} দিন)`);
        }
    });
    warnEl.innerText = warns.length ? `⚠️ সতর্কতা: ${warns.join(' | ')}!` : '';
}

async function submitLeaveHubApplication(mode = 'Approved') {
    const empId = (document.getElementById('lmEmpSelect')?.value || '').trim();
    const { selected, leaveType, breakdown, totalDays } = getLmSelectedTypesAndBreakdown();
    const fromDate = (document.getElementById('lmFromDate')?.value || '').trim();
    const toDate = (document.getElementById('lmToDate')?.value || fromDate).trim();
    const reason = (document.getElementById('lmReason')?.value || '').trim();
    const leaveAddress = (document.getElementById('lmAddress')?.value || '').trim();

    if (!empId) {
        alert('⚠️ অনুগ্রহ করে কর্মী নির্বাচন করুন।');
        return;
    }
    if (!selected.length) {
        alert('⚠️ অনুগ্রহ করে অন্তত একটি ছুটির ধরন (যেমন CL বা EL বা দুটোই) নির্বাচন করুন।');
        return;
    }
    if (selected.length > 1 && Object.keys(breakdown).length === 0) {
        alert('⚠️ সম্মিলিত ছুটির প্রতিটি ধরনে কত দিন কাটবে তা লিখুন।');
        return;
    }
    if (!fromDate) {
        alert('⚠️ অনুগ্রহ করে ছুটির শুরুর তারিখ দিন।');
        return;
    }

    try {
        const res = await fetch('/api/leave-management/applications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                emp_id: empId,
                leave_type: leaveType,
                breakdown: breakdown,
                from_date: fromDate,
                to_date: toDate,
                days: totalDays || 1,
                reason: reason,
                leave_address: leaveAddress,
                status: mode,
                source: 'leave_hub'
            })
        });
        const data = await res.json();
        if (data.success) {
            _syncEmployeeLeaveCache(data);
            const rEl = document.getElementById('lmReason');
            if (rEl) rEl.value = '';
            alert(data.message);
            await loadLeaveManagement(true);
            await onLmEmployeeChange();
            if (mode === 'Pending') switchLmSubTab('pending');
            else switchLmSubTab('today');
        } else {
            alert(`⚠️ ${data.message || 'সংরক্ষণ করা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

function _syncEmployeeLeaveCache(data) {
    if (!data || !Array.isArray(data.leave_records)) return;
    const empDbId = data.emp_db_id;
    const empIdEn = String(data.emp_id_en || '').trim();
    const recsJson = JSON.stringify(data.leave_records);

    // 1. Update cached allEmployees array so selecting this employee anywhere always has fresh leave_records
    if (Array.isArray(allEmployees)) {
        const target = allEmployees.find(e => (empDbId && e.id === empDbId) || (empIdEn && String(e.emp_id_en) === empIdEn));
        if (target) {
            target.leave_records = recsJson;
            if (data.leave_cl_taken !== undefined && data.leave_cl_taken !== null) target.leave_cl_taken = String(data.leave_cl_taken);
            if (data.leave_sl_taken !== undefined && data.leave_sl_taken !== null) target.leave_sl_taken = String(data.leave_sl_taken);
            if (data.leave_el_taken !== undefined && data.leave_el_taken !== null) target.leave_el_taken = String(data.leave_el_taken);
        }
    }

    // 2. If this employee is currently open in Personal File / Form 08 Register, refresh immediately!
    const curEmpId = (document.getElementById('emp_id_en')?.value || '').trim();
    if ((curEmpId && curEmpId === empIdEn) || (currentEmployee && empDbId && currentEmployee.id === empDbId)) {
        currentLeaveRecords = data.leave_records;
        if (currentEmployee) currentEmployee.leave_records = recsJson;
        const clEl = document.getElementById('leave_cl_taken');
        const slEl = document.getElementById('leave_sl_taken');
        const elEl = document.getElementById('leave_el_taken');
        if (clEl && data.leave_cl_taken !== undefined && data.leave_cl_taken !== null) clEl.value = data.leave_cl_taken;
        if (slEl && data.leave_sl_taken !== undefined && data.leave_sl_taken !== null) slEl.value = data.leave_sl_taken;
        if (elEl && data.leave_el_taken !== undefined && data.leave_el_taken !== null) elEl.value = data.leave_el_taken;
        if (typeof renderLeaveModule === 'function') renderLeaveModule();
        if (typeof updateAllDocumentsFromForm === 'function') updateAllDocumentsFromForm();
        if (typeof fetchEmployeeLeaveEntitlement === 'function') {
            fetchEmployeeLeaveEntitlement(true);
        }
    }
}

async function decideLeaveApplication(appId, action) {
    let rejectReason = '';
    if (action === 'reject') {
        rejectReason = prompt('প্রত্যাখ্যানের কারণ লিখুন (ঐচ্ছিক):', '') || '';
    } else if (action === 'cancel') {
        if (!confirm('এই অনুমোদিত ছুটি বাতিল করবেন? বাতিল করলে কর্মীর ছুটি রেজিস্টার (ফর্ম ০৮) থেকে এটি মুছে গিয়ে ব্যালেন্স ফেরত আসবে।')) return;
    }

    try {
        const res = await fetch(`/api/leave-management/applications/${appId}/decision`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: action, reject_reason: rejectReason })
        });
        const data = await res.json();
        if (data.success) {
            _syncEmployeeLeaveCache(data);
            alert(data.message);
            await loadLeaveManagement(true);
            await onLmEmployeeChange();
        } else {
            alert(`⚠️ ${data.message || 'আপডেট করা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function deleteLeaveApplication(appId) {
    if (!confirm('আপনি কি এই ছুটির রেকর্ড স্থায়ীভাবে মুছে ফেলতে চান? (ফর্ম ০৮ ছুটি রেজিস্টার থেকেও এটি মুছে যাবে)')) return;
    try {
        const res = await fetch(`/api/leave-management/applications/${appId}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success) {
            _syncEmployeeLeaveCache(data);
            alert(data.message);
            await loadLeaveManagement(true);
            await onLmEmployeeChange();
        } else {
            alert(`⚠️ ${data.message || 'মুছা যায়নি।'}`);
        }
    } catch (e) {
        alert('❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।');
    }
}

async function _loadFreshEmployeeById(empDbId) {
    if (!empDbId) return;
    try {
        const res = await fetch(`/api/employees/${empDbId}`);
        const data = await res.json();
        const empObj = (data && data.employee) ? data.employee : (data && data.id ? data : null);
        if (empObj) {
            const idx = allEmployees.findIndex(e => e.id === empObj.id);
            if (idx >= 0) allEmployees[idx] = empObj;
            loadEmployee(empObj);
            return;
        }
    } catch (e) {}
    const cached = allEmployees.find(e => e.id === empDbId);
    if (cached) loadEmployee(cached);
}

async function openEmpLeaveRegisterFromHub(empDbId) {
    await _loadFreshEmployeeById(empDbId);
    switchTab(7); // Form 08: Leave Register (Form-9)
}

async function openEmpForm16FromHub(empDbId, prefill) {
    await _loadFreshEmployeeById(empDbId);
    switchTab(17); // Form 16: Leave Application Form
    if (prefill) {
        setTimeout(() => {
            const setV = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null) el.value = v; };
            const types = String(prefill.type || '').toUpperCase().split('+').filter(Boolean);
            ['CL', 'SL', 'EL', 'ML'].forEach(k => {
                const c = document.getElementById(`laChk${k}`);
                if (c) c.checked = types.includes(k);
                const s = document.getElementById(`laSplit${k}`);
                if (s) s.value = (prefill.breakdown && prefill.breakdown[k]) ? prefill.breakdown[k] : (types.length === 1 && types[0] === k ? (prefill.days || 1) : 0);
            });
            setV('laFromDateInput', prefill.from || '');
            setV('laToDateInput', prefill.to || prefill.from || '');
            setV('laDaysInput', prefill.days ? toBnNum(prefill.days) : '');
            setV('laReasonInput', prefill.reason || '');
            if (prefill.address) setV('laAddressInput', prefill.address);
            if (typeof onLaTypeChecksChange === 'function') onLaTypeChecksChange(!(prefill.breakdown && Object.keys(prefill.breakdown).length > 1));
        }, 140);
    }
}

async function openSelectedEmpForm16FromHub() {
    const sel = document.getElementById('lmEmpSelect');
    const opt = sel?.selectedOptions?.[0];
    const dbId = opt ? parseInt(opt.getAttribute('data-dbid') || '0', 10) : 0;
    if (!dbId) {
        alert('⚠️ আগে একজন কর্মী নির্বাচন করুন।');
        return;
    }
    const { leaveType, breakdown, totalDays } = getLmSelectedTypesAndBreakdown();
    await openEmpForm16FromHub(dbId, {
        type: leaveType || 'CL',
        breakdown: breakdown,
        from: document.getElementById('lmFromDate')?.value || '',
        to: document.getElementById('lmToDate')?.value || '',
        days: totalDays || document.getElementById('lmDays')?.value || '1',
        reason: document.getElementById('lmReason')?.value || '',
        address: document.getElementById('lmAddress')?.value || ''
    });
}

// ---------------------------------------------------------------------
// 22. BOSS / MANAGEMENT ATTENDANCE REPORT PRINT (PRESENT / ABSENT / ALL)
// ---------------------------------------------------------------------

let bossAttReportMode = 'absent';
let bossAttReportData = null;

function _bossEsc(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function _bossFormatDateBn(dateStr) {
    if (!dateStr) return '-';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return dateStr;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    const dt = new Date(y, m - 1, d);
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const daysBn = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
    const wd = !isNaN(dt.getTime()) ? daysBn[dt.getDay()] : '';
    return `${String(d).padStart(2, '0')} ${monthsEn[m - 1] || m} ${y}${wd ? ` (${wd})` : ''}`;
}

function _bossSectionSortKey(sec) {
    const order = ['head office', 'factory staff', 'cartoon', 'poly', 'jacquard', 'crochet'];
    const low = String(sec || '').trim().toLowerCase();
    const idx = order.indexOf(low);
    return idx >= 0 ? `0${idx}_${low}` : `99_${low}`;
}

function _updateBossModePillsUI() {
    const activeColors = {
        present: { bg: '#15803d', border: '#15803d', color: '#ffffff' },
        absent: { bg: '#dc2626', border: '#dc2626', color: '#ffffff' },
        all: { bg: '#1d4ed8', border: '#1d4ed8', color: '#ffffff' },
        late: { bg: '#d97706', border: '#d97706', color: '#ffffff' },
        night_pending: { bg: '#6d28d9', border: '#6d28d9', color: '#ffffff' }
    };
    const idleColors = {
        present: { bg: '#ffffff', border: '#16a34a', color: '#15803d' },
        absent: { bg: '#ffffff', border: '#dc2626', color: '#b91c1c' },
        all: { bg: '#ffffff', border: '#1d4ed8', color: '#1d4ed8' },
        late: { bg: '#ffffff', border: '#d97706', color: '#b45309' },
        night_pending: { bg: '#ffffff', border: '#7c3aed', color: '#6d28d9' }
    };
    document.querySelectorAll('.boss-rep-pill').forEach(btn => {
        const m = btn.getAttribute('data-mode');
        const c = (m === bossAttReportMode) ? activeColors[m] : idleColors[m];
        if (c) {
            btn.style.background = c.bg;
            btn.style.borderColor = c.border;
            btn.style.color = c.color;
        }
    });
}

function setBossAttReportMode(mode) {
    bossAttReportMode = mode || 'absent';
    _updateBossModePillsUI();
    renderBossAttReportPreview();
}

async function openBossAttReportModal(defaultMode) {
    const modal = document.getElementById('bossAttReportModal');
    if (!modal) return;
    bossAttReportMode = defaultMode || 'absent';
    _updateBossModePillsUI();

    const dateInput = document.getElementById('bossRepDateInput');
    const dailyDateInput = document.getElementById('dailyAttDateInput');
    const todayStr = new Date().toLocaleDateString('en-CA');
    const targetDate = (dailyDateInput && dailyDateInput.value) ? dailyDateInput.value : todayStr;
    if (dateInput) dateInput.value = targetDate;

    modal.style.display = 'flex';
    await loadBossAttReportDate(document.getElementById('dailyAttSectionFilter')?.value || '');
}

function closeBossAttReportModal(event) {
    if (event && event.target && event.target.id !== 'bossAttReportModal') return;
    const modal = document.getElementById('bossAttReportModal');
    if (modal) modal.style.display = 'none';
}

async function loadBossAttReportDate(preselectSection) {
    const paper = document.getElementById('bossAttPreviewPaper');
    const dateVal = document.getElementById('bossRepDateInput')?.value || new Date().toLocaleDateString('en-CA');
    if (paper) {
        paper.innerHTML = `<div style="text-align:center; padding:36px; color:#2563eb; font-weight:600;">⏳ ${_bossEsc(dateVal)} তারিখের হাজিরা রিপোর্ট লোড হচ্ছে...</div>`;
    }
    try {
        const res = await fetch(`/api/daily-attendance?date=${encodeURIComponent(dateVal)}`);
        const data = await res.json();
        if (!data || !data.success) {
            if (paper) paper.innerHTML = `<div style="text-align:center; padding:30px; color:#dc2626;">❌ ডাটা লোড করা যায়নি।</div>`;
            return;
        }
        bossAttReportData = data;
        // Populate section dropdown
        const secSel = document.getElementById('bossRepSectionFilter');
        if (secSel) {
            const prev = (typeof preselectSection === 'string') ? preselectSection : secSel.value;
            const secs = Array.from(new Set((data.records || []).map(r => (r.section || 'Other').trim()).filter(Boolean)))
                .sort((a, b) => _bossSectionSortKey(a).localeCompare(_bossSectionSortKey(b)));
            secSel.innerHTML = `<option value="">সকল সেকশন (All Sections)</option>` +
                secs.map(s => `<option value="${_bossEsc(s)}">${_bossEsc(s)}</option>`).join('');
            if (prev && secs.includes(prev)) secSel.value = prev;
        }
        renderBossAttReportPreview();
    } catch (err) {
        console.error('Boss report load error:', err);
        if (paper) paper.innerHTML = `<div style="text-align:center; padding:30px; color:#dc2626;">❌ সার্ভারের সাথে যোগাযোগ করা যায়নি।</div>`;
    }
}

function _buildBossAttReportInnerHtml() {
    if (!bossAttReportData || !bossAttReportData.records) {
        return { html: '<div style="text-align:center; padding:30px; color:#64748b;">কোনো ডাটা পাওয়া যায়নি।</div>', count: 0, title: 'Daily Attendance Report' };
    }

    const allRecs = bossAttReportData.records || [];
    const selSec = (document.getElementById('bossRepSectionFilter')?.value || '').trim();
    const groupBySec = document.getElementById('bossRepGroupBySection')?.checked !== false;
    const includeSummary = document.getElementById('bossRepIncludeSummary')?.checked !== false;
    const includeSign = document.getElementById('bossRepIncludeSign')?.checked !== false;
    const reportDate = bossAttReportData.date || document.getElementById('bossRepDateInput')?.value || '';

    // Filter by section first (scope for KPIs & section summary)
    const scopedRecs = selSec
        ? allRecs.filter(r => String(r.section || '').trim() === selSec)
        : allRecs;

    // Filter by selected report mode
    const modeConfig = {
        present: {
            bn: 'দৈনিক উপস্থিত কর্মীদের তালিকা',
            en: 'DAILY PRESENT EMPLOYEE REPORT',
            accent: '#15803d',
            bgTint: '#f0fdf4',
            filter: r => r.status === 'Present' || r.status === 'Late'
        },
        absent: {
            bn: 'দৈনিক অনুপস্থিত কর্মীদের তালিকা',
            en: 'DAILY ABSENT EMPLOYEE REPORT',
            accent: '#b91c1c',
            bgTint: '#fef2f2',
            filter: r => r.status === 'Absent'
        },
        all: {
            bn: 'সম্পূর্ণ দৈনিক হাজিরা রিপোর্ট',
            en: 'COMPLETE DAILY ATTENDANCE REPORT',
            accent: '#1e3a8a',
            bgTint: '#eff6ff',
            filter: () => true
        },
        late: {
            bn: 'দৈনিক বিলম্ব (Late) কর্মীদের তালিকা',
            en: 'DAILY LATE ARRIVAL REPORT',
            accent: '#b45309',
            bgTint: '#fffbeb',
            filter: r => r.status === 'Late'
        },
        night_pending: {
            bn: 'আজকের নাইট শিফট (রাত ৮টায়) কর্মীদের তালিকা',
            en: 'TODAY SCHEDULED NIGHT SHIFT REPORT',
            accent: '#6d28d9',
            bgTint: '#f5f3ff',
            filter: r => r.status === 'NightPending'
        }
    };
    const cfg = modeConfig[bossAttReportMode] || modeConfig.absent;
    const listRecs = scopedRecs.filter(cfg.filter);

    // Compute scoped KPI totals
    let kTotal = scopedRecs.length, kPresent = 0, kLate = 0, kNightPending = 0, kLeave = 0, kAbsent = 0, kOff = 0;
    const secStats = {};
    scopedRecs.forEach(r => {
        const sec = (r.section || 'Other').trim();
        if (!secStats[sec]) secStats[sec] = { total: 0, present: 0, late: 0, nightPending: 0, leave: 0, absent: 0, off: 0 };
        secStats[sec].total++;
        if (r.status === 'Present') { kPresent++; secStats[sec].present++; }
        else if (r.status === 'Late') { kPresent++; kLate++; secStats[sec].present++; secStats[sec].late++; }
        else if (r.status === 'NightPending') { kNightPending++; secStats[sec].nightPending++; }
        else if (r.status === 'Leave') { kLeave++; secStats[sec].leave++; }
        else if (r.status === 'Absent') { kAbsent++; secStats[sec].absent++; }
        else { kOff++; secStats[sec].off++; }
    });
    const denom = Math.max(1, kTotal - kNightPending - kOff);
    const attPct = ((kPresent / denom) * 100).toFixed(1);

    // Print time
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const companyEn = document.querySelector('.printFactoryNameEn')?.innerText?.trim() || 'FAIR POLY LTD.';
    const companyBn = document.querySelector('.printFactoryNameBn')?.innerText?.trim() || 'ফেয়ার পলি লিঃ';

    // Section Summary Table HTML
    let secSummaryHtml = '';
    if (includeSummary && Object.keys(secStats).length > 0) {
        const sortedSecs = Object.keys(secStats).sort((a, b) => _bossSectionSortKey(a).localeCompare(_bossSectionSortKey(b)));
        const secRows = sortedSecs.map(sec => {
            const s = secStats[sec];
            const sDenom = Math.max(1, s.total - s.nightPending - s.off);
            const sPct = (s.total - s.nightPending - s.off) > 0 ? `${((s.present / sDenom) * 100).toFixed(0)}%` : '—';
            return `
                <tr>
                    <td style="text-align:left; font-weight:700;">${_bossEsc(sec)}</td>
                    <td>${s.total}</td>
                    <td style="color:#15803d; font-weight:700;">${s.present}</td>
                    <td style="color:#b45309;">${s.late}</td>
                    <td style="color:#6d28d9;">${s.nightPending}</td>
                    <td style="color:#0369a1;">${s.leave}</td>
                    <td style="color:#b91c1c; font-weight:700;">${s.absent}</td>
                    <td style="font-weight:700;">${sPct}</td>
                </tr>`;
        }).join('');
        secSummaryHtml = `
            <div class="br-sec-summary">
                <div class="br-subhead">সেকশনভিত্তিক সারসংক্ষেপ (Section-wise Summary)</div>
                <table class="br-table br-summary-table">
                    <thead>
                        <tr>
                            <th style="text-align:left;">সেকশন (Section)</th>
                            <th>মোট কর্মী</th>
                            <th>উপস্থিত</th>
                            <th>বিলম্ব</th>
                            <th>নাইট (রাত ৮টায়)</th>
                            <th>ছুটি</th>
                            <th>অনুপস্থিত</th>
                            <th>উপস্থিতি %</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${secRows}
                        <tr class="br-total-row">
                            <td style="text-align:left;">সর্বমোট (Total)</td>
                            <td>${kTotal}</td>
                            <td style="color:#15803d;">${kPresent}</td>
                            <td style="color:#b45309;">${kLate}</td>
                            <td style="color:#6d28d9;">${kNightPending}</td>
                            <td style="color:#0369a1;">${kLeave}</td>
                            <td style="color:#b91c1c;">${kAbsent}</td>
                            <td>${attPct}%</td>
                        </tr>
                    </tbody>
                </table>
            </div>`;
    }

    // Build Main List Table
    const isAbsentLike = (bossAttReportMode === 'absent' || bossAttReportMode === 'night_pending');
    const colCount = isAbsentLike ? 8 : 9;

    const renderStatusText = (r) => {
        if (r.status === 'Present') return `<span class="br-badge br-b-green">উপস্থিত</span>`;
        if (r.status === 'Late') return `<span class="br-badge br-b-amber">বিলম্ব (Late)</span>`;
        if (r.status === 'NightPending') return `<span class="br-badge br-b-purple">নাইট (রাত ৮টায়)</span>`;
        if (r.status === 'Leave') return `<span class="br-badge br-b-sky">${_bossEsc(r.status_bn || 'ছুটি')}</span>`;
        if (r.status === 'Holiday') return `<span class="br-badge br-b-purple">${_bossEsc(r.status_bn || 'হলিডে')}</span>`;
        if (r.status === 'Weekend') return `<span class="br-badge br-b-sky">সাপ্তাহিক ছুটি</span>`;
        return `<span class="br-badge br-b-red">অনুপস্থিত</span>`;
    };

    const renderShiftText = (r) => {
        if (r.is_friday_duty) return 'শুক্রবার ডিউটি';
        if (r.shift_type === 'Night') return 'নাইট শিফট';
        if (r.shift_type === 'Day') return 'ডে শিফট';
        return '—';
    };

    const buildRowHtml = (r, sl) => {
        if (isAbsentLike) {
            const noteText = r.manual_note ? _bossEsc(r.manual_note) : '';
            return `
                <tr>
                    <td>${sl}</td>
                    <td style="font-weight:700;">${_bossEsc(r.card_no)}</td>
                    <td style="text-align:left; font-weight:600;">${_bossEsc(r.name)}</td>
                    <td style="text-align:left;">${_bossEsc(r.designation || '-')}</td>
                    <td>${_bossEsc(r.section || '-')}</td>
                    <td>${renderShiftText(r)}</td>
                    <td>${renderStatusText(r)}</td>
                    <td style="text-align:left; color:#475569; min-width:110px;">${noteText}</td>
                </tr>`;
        }
        return `
            <tr>
                <td>${sl}</td>
                <td style="font-weight:700;">${_bossEsc(r.card_no)}</td>
                <td style="text-align:left; font-weight:600;">${_bossEsc(r.name)}</td>
                <td style="text-align:left;">${_bossEsc(r.designation || '-')}</td>
                <td>${_bossEsc(r.section || '-')}</td>
                <td>${renderShiftText(r)}</td>
                <td style="font-weight:600; white-space:nowrap;">${_bossEsc(r.in_time || '—')}</td>
                <td style="font-weight:600; white-space:nowrap;">${_bossEsc(r.out_time || '—')}</td>
                <td>${renderStatusText(r)}</td>
            </tr>`;
    };

    let mainBodyHtml = '';
    if (listRecs.length === 0) {
        mainBodyHtml = `<tr><td colspan="${colCount}" style="padding:20px; color:#64748b; text-align:center; font-weight:600;">এই তালিকায় কোনো কর্মী নেই (০ জন)।</td></tr>`;
    } else if (groupBySec && !selSec) {
        const grouped = {};
        listRecs.forEach(r => {
            const sec = (r.section || 'Other').trim();
            if (!grouped[sec]) grouped[sec] = [];
            grouped[sec].push(r);
        });
        const sortedSecs = Object.keys(grouped).sort((a, b) => _bossSectionSortKey(a).localeCompare(_bossSectionSortKey(b)));
        let globalSl = 1;
        sortedSecs.forEach(sec => {
            const grp = grouped[sec].sort((a, b) => (parseInt(a.card_no, 10) || 0) - (parseInt(b.card_no, 10) || 0));
            mainBodyHtml += `
                <tr class="br-group-row">
                    <td colspan="${colCount}" style="text-align:left; font-weight:700; padding:5px 8px;">
                        ▶ সেকশন: ${_bossEsc(sec)} — মোট ${grp.length} জন
                    </td>
                </tr>`;
            grp.forEach(r => {
                mainBodyHtml += buildRowHtml(r, globalSl++);
            });
        });
    } else {
        const sortedList = [...listRecs].sort((a, b) => (parseInt(a.card_no, 10) || 0) - (parseInt(b.card_no, 10) || 0));
        sortedList.forEach((r, idx) => {
            mainBodyHtml += buildRowHtml(r, idx + 1);
        });
    }

    const mainHeadHtml = isAbsentLike
        ? `<tr>
                <th style="width:32px;">ক্রমিক</th>
                <th style="width:58px;">কার্ড নং</th>
                <th style="text-align:left;">কর্মীর নাম (Name)</th>
                <th style="text-align:left;">পদবী (Designation)</th>
                <th style="width:82px;">সেকশন</th>
                <th style="width:74px;">শিফট</th>
                <th style="width:82px;">স্ট্যাটাস</th>
                <th style="width:120px;">মন্তব্য / কারণ</th>
           </tr>`
        : `<tr>
                <th style="width:30px;">ক্রমিক</th>
                <th style="width:55px;">কার্ড নং</th>
                <th style="text-align:left;">কর্মীর নাম (Name)</th>
                <th style="text-align:left;">পদবী (Designation)</th>
                <th style="width:78px;">সেকশন</th>
                <th style="width:68px;">শিফট</th>
                <th style="width:68px;">ইন টাইম</th>
                <th style="width:68px;">আউট টাইম</th>
                <th style="width:84px;">স্ট্যাটাস</th>
           </tr>`;

    const signHtml = includeSign ? `
        <div class="br-sign-grid">
            <div class="br-sign-box">
                <div class="br-sign-line"></div>
                <div class="br-sign-title">প্রস্তুতকারী (Prepared By)</div>
                <div class="br-sign-sub">HR &amp; Admin Department</div>
            </div>
            <div class="br-sign-box">
                <div class="br-sign-line"></div>
                <div class="br-sign-title">যাচাইকারী (Checked By)</div>
                <div class="br-sign-sub">Factory / Production Manager</div>
            </div>
            <div class="br-sign-box">
                <div class="br-sign-line"></div>
                <div class="br-sign-title">অনুমোদনকারী (Approved By)</div>
                <div class="br-sign-sub">Managing Director / GM</div>
            </div>
        </div>` : '';

    const fullHtml = `
        <div class="br-sheet">
            <div class="br-header">
                <div class="br-co-en">${_bossEsc(companyEn)}</div>
                <div class="br-co-bn">${_bossEsc(companyBn)} • কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।</div>
                <div class="br-title-bar" style="border-color:${cfg.accent}; background:${cfg.bgTint}; color:${cfg.accent};">
                    ${cfg.bn} (${cfg.en})
                </div>
                <div class="br-meta-row">
                    <span><strong>তারিখ:</strong> ${_bossEsc(_bossFormatDateBn(reportDate))}</span>
                    <span><strong>সেকশন:</strong> ${_bossEsc(selSec || 'সকল সেকশন (All)')}</span>
                    <span><strong>তালিকায় মোট:</strong> ${listRecs.length} জন</span>
                    <span><strong>প্রিন্ট সময়:</strong> ${_bossEsc(nowTime)}</span>
                </div>
            </div>

            <div class="br-kpi-strip">
                <div class="br-kpi"><span class="br-kpi-l">মোট কর্মী</span><span class="br-kpi-v">${kTotal}</span></div>
                <div class="br-kpi" style="border-top:2.5px solid #15803d;"><span class="br-kpi-l">উপস্থিত (${attPct}%)</span><span class="br-kpi-v" style="color:#15803d;">${kPresent}</span></div>
                <div class="br-kpi" style="border-top:2.5px solid #d97706;"><span class="br-kpi-l">বিলম্ব (Late)</span><span class="br-kpi-v" style="color:#b45309;">${kLate}</span></div>
                <div class="br-kpi" style="border-top:2.5px solid #7c3aed;"><span class="br-kpi-l">নাইট (রাত ৮টায়)</span><span class="br-kpi-v" style="color:#6d28d9;">${kNightPending}</span></div>
                <div class="br-kpi" style="border-top:2.5px solid #0284c7;"><span class="br-kpi-l">ছুটি (Leave)</span><span class="br-kpi-v" style="color:#0369a1;">${kLeave}</span></div>
                <div class="br-kpi" style="border-top:2.5px solid #dc2626;"><span class="br-kpi-l">অনুপস্থিত (Absent)</span><span class="br-kpi-v" style="color:#b91c1c;">${kAbsent}</span></div>
            </div>

            ${secSummaryHtml}

            <div class="br-subhead">${cfg.bn} — মোট ${listRecs.length} জন</div>
            <table class="br-table">
                <thead>${mainHeadHtml}</thead>
                <tbody>${mainBodyHtml}</tbody>
            </table>

            ${signHtml}
        </div>`;

    return { html: fullHtml, count: listRecs.length, title: `${cfg.en} - ${reportDate}` };
}

function _getBossAttReportCss(forIframe) {
    const iframeOnly = forIframe ? `
        @page { size: A4 portrait; margin: 10mm 9mm; }
        * { box-sizing: border-box; }
        body {
            font-family: 'Segoe UI', 'Nirmala UI', 'Kalpurush', 'Noto Sans Bengali', Arial, sans-serif;
            margin: 0; padding: 0; color: #0f172a; background: #ffffff;
            -webkit-print-color-adjust: exact; print-color-adjust: exact;
        }` : '';
    return `${iframeOnly}
        .br-sheet { width: 100%; font-size: 11px; line-height: 1.35; color: #0f172a; font-family: 'Segoe UI', 'Nirmala UI', 'Kalpurush', 'Noto Sans Bengali', Arial, sans-serif; }
        .br-sheet * { box-sizing: border-box; }
        .br-header { text-align: center; margin-bottom: 10px; }
        .br-co-en { font-size: 18px; font-weight: 800; letter-spacing: 0.6px; color: #0f172a; text-transform: uppercase; }
        .br-co-bn { font-size: 11px; color: #475569; margin-top: 2px; }
        .br-title-bar {
            display: inline-block; margin: 7px auto 6px auto; padding: 4px 16px;
            border: 1.5px solid #1e3a8a; border-radius: 5px; font-size: 12.5px; font-weight: 800;
        }
        .br-meta-row {
            display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
            border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1;
            padding: 4px 6px; font-size: 10.5px; color: #1e293b; background: #f8fafc;
        }
        .br-kpi-strip {
            display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin: 9px 0 10px 0;
        }
        .br-kpi {
            border: 1px solid #cbd5e1; border-radius: 5px; padding: 5px 6px; text-align: center; background: #ffffff;
        }
        .br-kpi-l { display: block; font-size: 9.5px; color: #475569; font-weight: 600; }
        .br-kpi-v { display: block; font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 1px; }
        .br-subhead {
            font-size: 11px; font-weight: 800; color: #0f172a; margin: 8px 0 4px 0;
            border-left: 3.5px solid #1e3a8a; padding-left: 7px;
        }
        .br-sec-summary { margin-bottom: 10px; break-inside: avoid; page-break-inside: avoid; }
        .br-table { width: 100%; border-collapse: collapse; font-size: 10.2px; text-align: center; }
        .br-table thead { display: table-header-group; }
        .br-table tr { page-break-inside: avoid; break-inside: avoid; }
        .br-table th {
            background: #f1f5f9; color: #0f172a; font-weight: 700;
            border: 1px solid #94a3b8; padding: 5px 4px;
        }
        .br-table td {
            border: 1px solid #cbd5e1; padding: 4px 5px; vertical-align: middle;
        }
        .br-summary-table td, .br-summary-table th { padding: 3.5px 5px; font-size: 10px; }
        .br-total-row td { background: #f1f5f9; font-weight: 800; border-top: 1.5px solid #475569; }
        .br-group-row td { background: #e2e8f0; color: #0f172a; font-size: 10.5px; border: 1px solid #94a3b8; }
        .br-badge {
            display: inline-block; padding: 1.5px 6px; border-radius: 9px; font-size: 9.5px; font-weight: 700; white-space: nowrap;
        }
        .br-b-green { background: #dcfce7; color: #15803d; }
        .br-b-amber { background: #fef3c7; color: #b45309; }
        .br-b-red { background: #fee2e2; color: #b91c1c; }
        .br-b-purple { background: #f3e8ff; color: #6d28d9; }
        .br-b-sky { background: #e0f2fe; color: #0369a1; }
        .br-sign-grid {
            display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px;
            margin-top: 34px; break-inside: avoid; page-break-inside: avoid;
        }
        .br-sign-box { text-align: center; }
        .br-sign-line { border-top: 1px solid #334155; margin-bottom: 4px; height: 22px; }
        .br-sign-title { font-size: 10.5px; font-weight: 700; color: #0f172a; }
        .br-sign-sub { font-size: 9.5px; color: #64748b; }
    `;
}

function renderBossAttReportPreview() {
    const paper = document.getElementById('bossAttPreviewPaper');
    const countInfo = document.getElementById('bossRepCountInfo');
    if (!paper) return;

    const built = _buildBossAttReportInnerHtml();
    paper.innerHTML = `<style>${_getBossAttReportCss(false)}</style>${built.html}`;
    if (countInfo) {
        countInfo.innerText = `📋 প্রিন্টের জন্য প্রস্তুত তালিকা: ${built.count} জন কর্মী`;
    }
}

function executeBossAttReportPrint() {
    const built = _buildBossAttReportInnerHtml();
    let iframe = document.getElementById('bossAttPrintFrame');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'bossAttPrintFrame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="bn">
<head>
    <meta charset="UTF-8">
    <title>${_bossEsc(built.title)}</title>
    <style>${_getBossAttReportCss(true)}</style>
</head>
<body>${built.html}</body>
</html>`);
    doc.close();

    setTimeout(() => {
        try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        } catch (e) {
            console.error('Iframe print error:', e);
            alert('প্রিন্ট ডায়ালগ খোলা যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন।');
        }
    }, 180);
}

// ---------------------------------------------------------------------
// 23. OFFICIAL MONTHLY PAY SLIP (FORM-38, RULE-111 — SINGLE & BULK 2/PAGE)
// ---------------------------------------------------------------------

let _activePaySlipRecords = [];
let _activePaySlipMonthLabel = '';
let _activePaySlipIsLiveMtd = false;

function _psEsc(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _normalizePaySlipRecord(r, mode) {
    const cid = String(r.emp_id || r.card_no || '').trim();
    const empObj = (allEmployees || []).find(e => String(e.emp_id_en || '').trim() === cid) || {};
    const gross = Number(r.gross || 0);
    const useG26Ps = isGazette2026JoinDate(empObj.joining_date_en, empObj.joining_date_bn);
    const medical = (r.medical !== undefined && r.medical !== null) ? Number(r.medical) : (gross > 3000 ? (useG26Ps ? 1000 : 750) : 0);
    const ta = (r.ta !== undefined && r.ta !== null) ? Number(r.ta) : (gross > 3000 ? (useG26Ps ? 730 : 450) : 0);
    const fa = (r.fa !== undefined && r.fa !== null) ? Number(r.fa) : (gross > 3000 ? (useG26Ps ? 1500 : 1250) : 0);
    const basic = (r.basic !== undefined && r.basic !== null && Number(r.basic) > 0)
        ? Number(r.basic)
        : (gross > 3000 ? Math.round((gross - (medical + ta + fa)) / 1.5) : Math.round(gross * 0.6));
    const house = (r.house_rent !== undefined && r.house_rent !== null && Number(r.house_rent) > 0)
        ? Number(r.house_rent)
        : Math.round(basic * 0.5);

    const isLive = (mode === 'live_mtd');
    const accruedGross = isLive ? Number(r.accrued_gross || gross) : gross;
    const absDed = Number(r.absent_deduction || 0);
    const netSalary = isLive ? Number(r.earned_net || 0) : Number(r.net_salary || 0);
    const otHours = Number(r.ot_hours || 0);
    const otRate = Number(r.ot_rate || (basic > 0 ? ((basic / 208) * 2) : 0));
    const otAmount = Number(r.ot_amount || 0);
    const totalPayable = isLive ? Number(r.total_payable || (netSalary + otAmount)) : Math.round(netSalary + otAmount);

    return {
        emp_id: cid,
        name: r.name || empObj.name_bn || empObj.name_en || '-',
        designation: r.designation || empObj.designation_bn || empObj.designation_en || '-',
        section: r.section || empObj.section_en || empObj.section_bn || '-',
        grade: r.grade || empObj.grade || '-',
        joining_date: empObj.joining_date_en || empObj.joining_date_bn || '-',
        basic: Math.round(basic),
        house_rent: Math.round(house),
        medical: Math.round(medical),
        ta: Math.round(ta),
        fa: Math.round(fa),
        gross: Math.round(gross),
        accrued_gross: Math.round(accruedGross),
        present_days: r.present_days ?? 0,
        absent_days: r.absent_days ?? 0,
        leave_days: r.leave_days ?? 0,
        holiday_days: r.holiday_days ?? 0,
        payable_days: r.payable_days ?? 0,
        absent_deduction: Math.round(absDed),
        ot_hours: otHours,
        ot_rate: otRate ? Number(otRate).toFixed(2) : '0.00',
        ot_amount: Math.round(otAmount),
        net_salary: Math.round(netSalary),
        total_payable: Math.round(totalPayable),
        is_live: isLive
    };
}

function _buildSinglePaySlipCardHtml(rec, monthLabel) {
    const companyEn = document.querySelector('.printFactoryNameEn')?.innerText?.trim() || 'FAIR POLY LTD.';
    const companyBn = document.querySelector('.printFactoryNameBn')?.innerText?.trim() || 'ফেয়ার পলি লিঃ';
    const subTag = rec.is_live ? 'চলতি মাসের লাইভ পে স্লিপ (Live MTD)' : 'মাসিক মজুরী স্লিপ (ফরম-৩৮, বিধি-১১১)';
    const grossRowLabel = rec.is_live ? 'আনুপাতিক গ্রস (আজ পর্যন্ত)' : 'মোট গ্রস বেতন (Gross)';
    const grossRowVal = rec.is_live ? rec.accrued_gross : rec.gross;

    return `
        <div class="ps-card">
            <div class="ps-hdr">
                <div class="ps-hdr-left">
                    <div class="ps-co-en">${_psEsc(companyEn)}</div>
                    <div class="ps-co-bn">${_psEsc(companyBn)} • কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।</div>
                </div>
                <div class="ps-hdr-right">
                    <div class="ps-badge">PAY SLIP / পে স্লিপ</div>
                    <div class="ps-month">${_psEsc(monthLabel)}</div>
                </div>
            </div>
            <div class="ps-subbar">${subTag}</div>

            <div class="ps-emp-grid">
                <div><strong>কার্ড নং:</strong> ${_psEsc(rec.emp_id)}</div>
                <div><strong>নাম:</strong> ${_psEsc(rec.name)}</div>
                <div><strong>সেকশন:</strong> ${_psEsc(rec.section)}</div>
                <div><strong>পদবী:</strong> ${_psEsc(rec.designation)}</div>
                <div><strong>গ্রেড:</strong> ${_psEsc(rec.grade)}</div>
                <div><strong>যোগদান:</strong> ${_psEsc(rec.joining_date)}</div>
            </div>

            <div class="ps-att-strip">
                <span>উপস্থিত (P): <strong>${rec.present_days}</strong></span>
                <span>অনুপস্থিত (A): <strong style="color:#b91c1c;">${rec.absent_days}</strong></span>
                <span>ছুটি (L): <strong style="color:#0369a1;">${rec.leave_days}</strong></span>
                <span>হলিডে (H): <strong>${rec.holiday_days}</strong></span>
                <span>প্রদেয় দিন: <strong style="color:#15803d;">${rec.payable_days}</strong></span>
                <span>ওটি: <strong style="color:#b45309;">${rec.ot_hours} ঘ.</strong> (@৳${rec.ot_rate})</span>
            </div>

            <div class="ps-tables-row">
                <table class="ps-tbl">
                    <thead><tr><th colspan="2" style="background:#ecfdf5; color:#065f46;">আয় ও ভাতাসমূহ (Earnings)</th></tr></thead>
                    <tbody>
                        <tr><td>মূল মজুরি (Basic)</td><td class="ps-num">৳ ${rec.basic.toLocaleString()}</td></tr>
                        <tr><td>বাড়ি ভাড়া (House Rent)</td><td class="ps-num">৳ ${rec.house_rent.toLocaleString()}</td></tr>
                        <tr><td>চিকিৎসা ভাতা (Medical)</td><td class="ps-num">৳ ${rec.medical.toLocaleString()}</td></tr>
                        <tr><td>খাদ্য ও যাতায়াত (Food + TA)</td><td class="ps-num">৳ ${(rec.fa + rec.ta).toLocaleString()}</td></tr>
                        <tr style="background:#f8fafc; font-weight:700;"><td>${grossRowLabel}</td><td class="ps-num">৳ ${grossRowVal.toLocaleString()}</td></tr>
                        <tr><td>ওভারটাইম বিল (OT Amount)</td><td class="ps-num" style="color:#b45309; font-weight:700;">৳ ${rec.ot_amount.toLocaleString()}</td></tr>
                    </tbody>
                </table>

                <table class="ps-tbl">
                    <thead><tr><th colspan="2" style="background:#fef2f2; color:#991b1b;">কর্তনসমূহ (Deductions)</th></tr></thead>
                    <tbody>
                        <tr><td>অনুপস্থিতি কর্তন (Absent)</td><td class="ps-num" style="color:#b91c1c;">৳ ${rec.absent_deduction.toLocaleString()}</td></tr>
                        <tr><td>অগ্রিম / অন্যান্য কর্তন</td><td class="ps-num">৳ ০</td></tr>
                        <tr style="background:#fef2f2; font-weight:700;"><td>মোট কর্তন (Total Ded.)</td><td class="ps-num" style="color:#b91c1c;">৳ ${rec.absent_deduction.toLocaleString()}</td></tr>
                        <tr><td>মূল প্রদেয় বেতন (ওটি বাদে)</td><td class="ps-num" style="font-weight:700;">৳ ${rec.net_salary.toLocaleString()}</td></tr>
                        <tr><td>ওভারটাইম প্রদেয় (OT)</td><td class="ps-num" style="font-weight:700;">৳ ${rec.ot_amount.toLocaleString()}</td></tr>
                        <tr style="background:#dcfce7; font-weight:800; font-size:11px;">
                            <td style="color:#14532d;">সর্বমোট নিট প্রদেয় (Net Payable)</td>
                            <td class="ps-num" style="color:#14532d; font-size:12px;">৳ ${rec.total_payable.toLocaleString()}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="ps-sign-row">
                <div>কর্মীর স্বাক্ষর / টিপসহি</div>
                <div>হিসাব বিভাগ (Accounts)</div>
                <div>কর্তৃপক্ষের স্বাক্ষর (HR &amp; Admin)</div>
            </div>
        </div>`;
}

function _getPaySlipCss(forIframe) {
    const iframeOnly = forIframe ? `
        @page { size: A4 portrait; margin: 7mm 8mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Segoe UI', 'Nirmala UI', 'Kalpurush', Arial, sans-serif; margin: 0; padding: 0; color: #0f172a; background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    ` : '';
    return `${iframeOnly}
        .ps-page-pair { page-break-after: always; break-after: page; }
        .ps-page-pair:last-child { page-break-after: auto; break-after: auto; }
        .ps-cut-line {
            border-top: 1.5px dashed #64748b; text-align: center; margin: 9px 0; position: relative; height: 12px;
        }
        .ps-cut-line span {
            background: #ffffff; padding: 0 8px; font-size: 9.5px; color: #64748b; position: relative; top: -8px;
        }
        .ps-card {
            background: #ffffff; border: 1.5px solid #334155; border-radius: 5px; padding: 9px 12px;
            margin-bottom: 10px; font-family: 'Segoe UI', 'Nirmala UI', 'Kalpurush', Arial, sans-serif;
            color: #0f172a; break-inside: avoid; page-break-inside: avoid;
        }
        .ps-card * { box-sizing: border-box; }
        .ps-hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid #0f172a; padding-bottom: 4px; }
        .ps-co-en { font-size: 14px; font-weight: 800; letter-spacing: 0.4px; text-transform: uppercase; }
        .ps-co-bn { font-size: 9.5px; color: #475569; }
        .ps-hdr-right { text-align: right; }
        .ps-badge { display: inline-block; background: #0f766e; color: #ffffff; padding: 2px 9px; border-radius: 4px; font-size: 10px; font-weight: 800; }
        .ps-month { font-size: 10.5px; font-weight: 700; color: #0f172a; margin-top: 2px; }
        .ps-subbar { font-size: 9.5px; font-weight: 700; color: #1e3a8a; text-align: center; background: #eff6ff; padding: 2px 6px; margin: 4px 0; border-radius: 3px; }
        .ps-emp-grid { display: grid; grid-template-columns: 0.8fr 1.5fr 1fr; gap: 3px 10px; font-size: 10px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 4px; padding: 5px 8px; margin-bottom: 5px; }
        .ps-att-strip { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; font-size: 9.5px; border: 1px solid #cbd5e1; border-radius: 4px; padding: 3.5px 8px; margin-bottom: 6px; background: #ffffff; }
        .ps-tables-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .ps-tbl { width: 100%; border-collapse: collapse; font-size: 9.8px; }
        .ps-tbl th { border: 1px solid #94a3b8; padding: 3.5px 6px; text-align: center; font-weight: 800; }
        .ps-tbl td { border: 1px solid #cbd5e1; padding: 3px 6px; }
        .ps-num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .ps-sign-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; margin-top: 22px; }
        .ps-sign-row div { text-align: center; border-top: 1px solid #334155; padding-top: 3px; font-size: 9.5px; font-weight: 700; color: #1e293b; }
    `;
}

function _buildPaySlipDocumentInnerHtml(records, monthLabel) {
    let html = '';
    for (let i = 0; i < records.length; i += 2) {
        const first = _buildSinglePaySlipCardHtml(records[i], monthLabel);
        const second = (i + 1 < records.length)
            ? `<div class="ps-cut-line"><span>✂ এখান থেকে কাটুন</span></div>` + _buildSinglePaySlipCardHtml(records[i + 1], monthLabel)
            : '';
        html += `<div class="ps-page-pair">${first}${second}</div>`;
    }
    return html;
}

function _showPaySlipModalWithRecords(records, monthLabel, isLive) {
    _activePaySlipRecords = records;
    _activePaySlipMonthLabel = monthLabel;
    _activePaySlipIsLiveMtd = isLive;

    const modal = document.getElementById('paySlipModal');
    const preview = document.getElementById('paySlipPreviewArea');
    const cntLbl = document.getElementById('paySlipCountLbl');
    const titleEl = document.getElementById('paySlipModalTitle');
    if (!modal || !preview) return;

    if (titleEl) {
        titleEl.innerText = records.length === 1
            ? `🧾 পে স্লিপ — #${records[0].emp_id} ${records[0].name} (${monthLabel})`
            : `🧾 সকল কর্মীর পে স্লিপ — ${monthLabel} (${records.length} জন)`;
    }
    if (cntLbl) {
        const pages = Math.ceil(records.length / 2);
        cntLbl.innerText = `মোট পে স্লিপ: ${records.length} জন (প্রিন্ট পেজ: ${pages}টি A4 — প্রতি পেজে ২টি)`;
    }
    preview.innerHTML = `<style>${_getPaySlipCss(false)}</style>${_buildPaySlipDocumentInnerHtml(records, monthLabel)}`;
    modal.style.display = 'flex';
}

function openSinglePaySlip(mode, empId) {
    const cid = String(empId || '').trim();
    if (mode === 'live_mtd') {
        const recs = currentLiveMtdData?.records || [];
        const found = recs.find(r => String(r.emp_id) === cid);
        if (!found) { alert('এই কর্মীর লাইভ বেতন ডাটা পাওয়া যায়নি।'); return; }
        const mLbl = `${currentLiveMtdData?.meta?.month_str || ''} (১–${currentLiveMtdData?.meta?.as_of_day || ''} দিন লাইভ)`;
        _showPaySlipModalWithRecords([_normalizePaySlipRecord(found, 'live_mtd')], mLbl, true);
    } else {
        const recs = currentPayrollRecords || [];
        const found = recs.find(r => String(r.emp_id) === cid);
        if (!found) { alert('এই কর্মীর স্যালারি ডাটা পাওয়া যায়নি।'); return; }
        const mLbl = document.getElementById('salarySheetMonthTitle')?.innerText?.trim() || document.getElementById('payrollMonthSelect')?.value || '';
        _showPaySlipModalWithRecords([_normalizePaySlipRecord(found, 'saved')], mLbl, false);
    }
}

function openBulkPaySlipModal() {
    if (currentPayrollSubTab === 'live_mtd') {
        const allRecs = currentLiveMtdData?.records || [];
        const secVal = (document.getElementById('liveMtdSectionFilter')?.value || '').trim().toLowerCase();
        const q = (document.getElementById('liveMtdSearchInput')?.value || '').trim().toLowerCase();
        const filtered = allRecs.filter(r => {
            if (secVal && String(r.section || '').trim().toLowerCase() !== secVal) return false;
            if (q && !(String(r.emp_id).toLowerCase().includes(q) || String(r.name || '').toLowerCase().includes(q))) return false;
            return true;
        });
        if (!filtered.length) { alert('প্রিন্ট করার মতো কোনো লাইভ বেতন রেকর্ড নেই।'); return; }
        const mLbl = `${currentLiveMtdData?.meta?.month_str || ''} (১–${currentLiveMtdData?.meta?.as_of_day || ''} দিন লাইভ)`;
        _showPaySlipModalWithRecords(filtered.map(r => _normalizePaySlipRecord(r, 'live_mtd')), mLbl, true);
    } else {
        const allRecs = currentPayrollRecords || [];
        const secVal = (document.getElementById('payrollFilterSection')?.value || '').trim().toLowerCase();
        const q = (document.getElementById('payrollFilterSearch')?.value || '').trim().toLowerCase();
        const filtered = allRecs.filter(r => {
            if (secVal && String(r.section || '').trim().toLowerCase() !== secVal) return false;
            if (q && !(String(r.emp_id).toLowerCase().includes(q) || String(r.name || '').toLowerCase().includes(q))) return false;
            return true;
        });
        if (!filtered.length) { alert('প্রিন্ট করার মতো কোনো স্যালারি রেকর্ড পাওয়া যায়নি।'); return; }
        const mLbl = document.getElementById('salarySheetMonthTitle')?.innerText?.trim() || document.getElementById('payrollMonthSelect')?.value || '';
        _showPaySlipModalWithRecords(filtered.map(r => _normalizePaySlipRecord(r, 'saved')), mLbl, false);
    }
}

function closePaySlipModal(event) {
    if (event && event.target && event.target.id !== 'paySlipModal') return;
    const modal = document.getElementById('paySlipModal');
    if (modal) modal.style.display = 'none';
}

function executePaySlipPrint() {
    if (!_activePaySlipRecords || !_activePaySlipRecords.length) return;
    let iframe = document.getElementById('paySlipPrintFrame');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'paySlipPrintFrame';
        iframe.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0;';
        document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><title>Pay Slip - ${_psEsc(_activePaySlipMonthLabel)}</title><style>${_getPaySlipCss(true)}</style></head><body>${_buildPaySlipDocumentInnerHtml(_activePaySlipRecords, _activePaySlipMonthLabel)}</body></html>`);
    doc.close();
    setTimeout(() => {
        try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        } catch (e) {
            console.error('Pay Slip print error:', e);
            alert('প্রিন্ট ডায়ালগ খোলা যায়নি।');
        }
    }, 180);
}

// =====================================================================
// JANUARY 2027 GAZETTE 2026 INCREMENT & SALARY ADJUSTMENT PLANNER
// =====================================================================

function _j27Fmt(n) {
    const num = Math.round(Number(n) || 0);
    return num.toLocaleString('en-US');
}

function _j27Esc(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function loadJan2027IncrementPlan() {
    const tbody = document.getElementById('j27WorkerTableBody');
    if (tbody && !currentJan2027PlanData) {
        tbody.innerHTML = '<tr><td colspan="12" style="padding:24px; color:#b45309; border:1px solid #cbd5e1; font-weight:600;">⏳ জানুয়ারী ২০২৭ গেজেট ইনক্রিমেন্ট হিসাব করা হচ্ছে...</td></tr>';
    }
    try {
        const res = await fetch('/api/gazette-2027-increment');
        const data = await res.json();
        if (!data.success) {
            if (tbody) tbody.innerHTML = `<tr><td colspan="12" style="padding:20px; color:#dc2626; border:1px solid #cbd5e1;">ডাটা লোড ব্যর্থ হয়েছে।</td></tr>`;
            return;
        }
        currentJan2027PlanData = data;
        renderJan2027IncrementUI();
    } catch (e) {
        console.error('Jan 2027 increment load error:', e);
        if (tbody) tbody.innerHTML = `<tr><td colspan="12" style="padding:20px; color:#dc2626; border:1px solid #cbd5e1;">সার্ভার সংযোগে সমস্যা হয়েছে।</td></tr>`;
    }
}

function _getFilteredJan2027Rows() {
    if (!currentJan2027PlanData || !currentJan2027PlanData.rows) return [];
    const q = (document.getElementById('j27SearchInput')?.value || '').trim().toLowerCase();
    const sec = (document.getElementById('j27SectionFilter')?.value || '').trim().toLowerCase();
    const elig = (document.getElementById('j27EligFilter')?.value || 'all');
    return currentJan2027PlanData.rows.filter(r => {
        if (sec && String(r.section_en || '').trim().toLowerCase() !== sec) return false;
        if (elig === 'elig5' && !r.eligible_5pct) return false;
        if (elig === 'under1' && r.eligible_5pct) return false;
        if (elig === 'custom' && !r.is_custom && !r.is_grade_overridden) return false;
        if (q) {
            const hay = `${r.emp_id_en} ${r.name_en} ${r.name_bn} ${r.designation_en} ${r.designation_bn} ${r.section_en} ${r.mapped_grade}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
}

function renderJan2027IncrementUI() {
    const data = currentJan2027PlanData;
    if (!data) return;
    const sm = data.summary || {};

    // Status Banner & Apply button state
    const banner = document.getElementById('jan2027StatusBanner');
    const applyBtn = document.getElementById('btnApplyJan2027');
    if (banner) {
        if (data.is_applied) {
            banner.style.background = 'rgba(16,185,129,0.22)';
            banner.style.borderColor = 'rgba(52,211,153,0.65)';
            banner.style.color = '#d1fae5';
            banner.innerHTML = `✅ <strong>প্রোফাইলে কার্যকর হয়েছে!</strong><br>তারিখ: ${_j27Esc(data.applied_at)} | সকল কর্মীর ফাইল ২০২৬ গেজেট অনুযায়ী আপডেটেড।`;
        } else {
            banner.style.background = 'rgba(254,243,199,0.16)';
            banner.style.borderColor = 'rgba(251,191,36,0.55)';
            banner.style.color = '#fde68a';
            banner.innerHTML = `🛡️ <strong>প্রিভিউ ও পরিকল্পনা মোড:</strong> ডিসেম্বর ২০২৬ এর বর্তমান বেতন ও পে-স্লিপ অপরিবর্তিত রয়েছে। যাচাইয়ের পর ১লা জানুঃ ২০২৭ হতে কার্যকর করুন।`;
        }
    }
    if (applyBtn) {
        applyBtn.textContent = data.is_applied ? '🔄 পুনরায় প্রোফাইলে সিঙ্ক করুন' : '✅ ১লা জানুঃ ২০২৭ প্রোফাইলে কার্যকর করুন';
        applyBtn.style.background = data.is_applied ? '#059669' : '#b45309';
    }

    // KPIs
    const elCount = document.getElementById('j27KpiCount');
    const elCountSub = document.getElementById('j27KpiCountSub');
    if (elCount) elCount.textContent = `${toBnNum(sm.total_employees || 0)} জন`;
    if (elCountSub) elCountSub.textContent = `১+ বছর (৫%): ${toBnNum(sm.eligible_5pct_count || 0)} | <১ বছর: ${toBnNum(sm.under_1yr_count || 0)}`;

    const elCur = document.getElementById('j27KpiCurTotal');
    if (elCur) elCur.textContent = `৳ ${_j27Fmt(sm.current_total_gross)}`;

    const elNew = document.getElementById('j27KpiNewTotal');
    if (elNew) elNew.textContent = `৳ ${_j27Fmt(sm.new_total_gross)}`;

    const elInc = document.getElementById('j27KpiIncTotal');
    const elIncSub = document.getElementById('j27KpiIncSub');
    if (elInc) elInc.textContent = `+৳ ${_j27Fmt(sm.total_increase)}`;
    if (elIncSub) elIncSub.textContent = `গড় বৃদ্ধি: +${sm.total_increase_pct || 0}% (কাস্টম এডিট: ${toBnNum(sm.custom_override_count || 0)} জন)`;

    const elExcl = document.getElementById('j27KpiExcluded');
    if (elExcl) elExcl.textContent = `${toBnNum(data.excluded_dec2026_count || 0)} জন`;

    // Populate Section filter once/preserve selection
    const secSel = document.getElementById('j27SectionFilter');
    if (secSel) {
        const prev = secSel.value;
        secSel.innerHTML = '<option value="">সকল সেকশন (All)</option>';
        (data.sections || []).forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.section;
            opt.textContent = `${s.section} (${s.count} জন)`;
            secSel.appendChild(opt);
        });
        if (prev) secSel.value = prev;
    }

    // Section Summary Table
    const secBody = document.getElementById('j27SectionTableBody');
    if (secBody) {
        let sHtml = '';
        (data.sections || []).forEach(s => {
            sHtml += `<tr>
                <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${_j27Esc(s.section)}</td>
                <td style="border:1px solid #cbd5e1; padding:6px 6px;">${toBnNum(s.count)} জন</td>
                <td style="border:1px solid #cbd5e1; padding:6px 6px; color:#047857; font-weight:600;">${toBnNum(s.eligible_5pct)} জন</td>
                <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right;">৳ ${_j27Fmt(s.current_gross)}</td>
                <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; font-weight:700; color:#0f172a;">৳ ${_j27Fmt(s.new_gross)}</td>
                <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; font-weight:700; background:#ecfdf5; color:#065f46;">+৳ ${_j27Fmt(s.increase)}</td>
                <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; color:#b45309; font-weight:700;">+${s.increase_pct}%</td>
            </tr>`;
        });
        sHtml += `<tr style="background:#e2e8f0; font-weight:800;">
            <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:left;">সর্বমোট (Grand Total)</td>
            <td style="border:1px solid #94a3b8; padding:7px 6px;">${toBnNum(sm.total_employees)} জন</td>
            <td style="border:1px solid #94a3b8; padding:7px 6px; color:#065f46;">${toBnNum(sm.eligible_5pct_count)} জন</td>
            <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:right;">৳ ${_j27Fmt(sm.current_total_gross)}</td>
            <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:right;">৳ ${_j27Fmt(sm.new_total_gross)}</td>
            <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:right; background:#bbf7d0; color:#14532d;">+৳ ${_j27Fmt(sm.total_increase)}</td>
            <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:right; color:#92400e;">+${sm.total_increase_pct}%</td>
        </tr>`;
        secBody.innerHTML = sHtml;
    }

    filterJan2027Table();
}

function filterJan2027Table() {
    const tbody = document.getElementById('j27WorkerTableBody');
    const tfoot = document.getElementById('j27WorkerTableFoot');
    const countBadge = document.getElementById('j27RowCountBadge');
    if (!tbody || !currentJan2027PlanData) return;

    const rows = _getFilteredJan2027Rows();
    const grades = currentJan2027PlanData.grades_catalog || [];

    if (countBadge) {
        countBadge.textContent = `প্রদর্শিত: ${toBnNum(rows.length)} / ${toBnNum((currentJan2027PlanData.rows || []).length)} জন`;
    }

    if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="12" style="padding:20px; color:#64748b; border:1px solid #cbd5e1;">কোনো কর্মী পাওয়া যায়নি।</td></tr>';
        if (tfoot) tfoot.style.display = 'none';
        return;
    }

    let sumOld = 0, sumNew = 0, sumInc = 0, sumNewBasic = 0;
    let html = '';

    rows.forEach((r, idx) => {
        sumOld += Number(r.old_gross || 0);
        sumNew += Number(r.final_new_gross || 0);
        sumInc += Number(r.increase_amount || 0);
        sumNewBasic += Number(r.new_basic || 0);

        const gradeOpts = grades.map(g =>
            `<option value="${_j27Esc(g.code)}" ${g.code === r.mapped_grade ? 'selected' : ''}>${_j27Esc(g.code)} (${_j27Fmt(g.min_gross)}৳)</option>`
        ).join('');

        const srvBadge = r.eligible_5pct
            ? `<span style="display:inline-block; background:#dcfce7; color:#166534; font-size:9.5px; padding:1px 5px; border-radius:4px; font-weight:700;">${r.service_years} বছর (৫%)</span>`
            : `<span style="display:inline-block; background:#f1f5f9; color:#475569; font-size:9.5px; padding:1px 5px; border-radius:4px; font-weight:600;">${r.service_months} মাস (&lt;১ বছর)</span>`;

        const basisBg = r.is_custom
            ? 'background:#ede9fe; color:#5b21b6;'
            : (r.basis_bn.includes('সর্বনিম্ন স্কেল') ? 'background:#dbeafe; color:#1e40af;' : 'background:#fef3c7; color:#92400e;');

        const resetBtn = (r.is_custom || r.is_grade_overridden)
            ? `<button type="button" title="অটো হিসাবে রিসেট করুন" onclick="updateJan2027Override('${_j27Esc(r.emp_id_en)}', {reset:true})" style="margin-left:3px; background:#fee2e2; color:#991b1b; border:1px solid #fca5a5; border-radius:4px; padding:2px 5px; font-size:10px; cursor:pointer;">↺</button>`
            : '';

        html += `<tr style="${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
            <td style="border:1px solid #cbd5e1; padding:5px 3px;">${idx + 1}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 4px; font-weight:700; color:#1e3a8a;">${_j27Esc(r.emp_id_en)}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:left;">
                <div style="font-weight:700; color:#0f172a;">${_j27Esc(r.name_en || r.name_bn)}</div>
                <div style="font-size:10px; color:#64748b; margin-top:1px;">যোগদান: ${_j27Esc(r.joining_date_en || r.joining_date_bn || '—')} ${srvBadge}</div>
            </td>
            <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:left;">
                <div style="font-weight:600; color:#334155;">${_j27Esc(r.section_en)}</div>
                <div style="font-size:10px; color:#64748b;">${_j27Esc(r.designation_en)}</div>
            </td>
            <td style="border:1px solid #cbd5e1; padding:5px 5px; text-align:right;">
                <div style="font-weight:700; color:#334155;">৳ ${_j27Fmt(r.old_gross)}</div>
                <div style="font-size:9.5px; color:#64748b;">গ্রেড: ${_j27Esc(r.old_grade || '—')}</div>
            </td>
            <td style="border:1px solid #cbd5e1; padding:5px 5px; text-align:right; color:#475569;">
                ${r.eligible_5pct ? `<div>৳ ${_j27Fmt(r.pre_inc_gross)}</div><div style="font-size:9px; color:#059669;">+২,০০০ = ${_j27Fmt(r.rule_plus2000_gross)}</div>` : `<div style="color:#94a3b8;">প্রযোজ্য নয়</div><div style="font-size:9px; color:#64748b;">+২,০০০ = ${_j27Fmt(r.rule_plus2000_gross)}</div>`}
            </td>
            <td style="border:1px solid #cbd5e1; padding:4px 4px;">
                <select onchange="updateJan2027Override('${_j27Esc(r.emp_id_en)}', {mapped_grade: this.value})" style="width:100%; max-width:142px; padding:3px 4px; font-size:10.5px; border:1px solid ${r.is_grade_overridden ? '#7c3aed' : '#cbd5e1'}; border-radius:4px; background:${r.is_grade_overridden ? '#f5f3ff' : 'white'}; font-weight:600;">
                    ${gradeOpts}
                </select>
            </td>
            <td style="border:1px solid #cbd5e1; padding:4px 4px; background:#ecfdf5;">
                <div style="display:flex; align-items:center; justify-content:center;">
                    <input type="number" step="1" min="0" value="${r.final_new_gross}" onchange="updateJan2027Override('${_j27Esc(r.emp_id_en)}', {custom_gross: this.value})" style="width:76px; text-align:right; padding:3px 5px; font-size:11.5px; font-weight:800; color:#065f46; border:1px solid ${r.is_custom ? '#7c3aed' : '#6ee7b7'}; border-radius:4px; background:${r.is_custom ? '#f5f3ff' : '#ffffff'};">
                    ${resetBtn}
                </div>
            </td>
            <td style="border:1px solid #cbd5e1; padding:5px 5px; font-size:10px; text-align:left; color:#334155; white-space:nowrap;">
                <div>মূল: <strong>${_j27Fmt(r.new_basic)}</strong> | ভাড়া: ${_j27Fmt(r.new_hr)}</div>
                <div style="color:#64748b;">ভাতা: ৩,২৩০ | ওটি: ${r.new_ot_rate > 0 ? r.new_ot_rate + '৳' : 'N/A'}</div>
            </td>
            <td style="border:1px solid #cbd5e1; padding:5px 5px; text-align:right; background:#fffbeb;">
                <div style="font-weight:800; color:#b45309;">+৳ ${_j27Fmt(r.increase_amount)}</div>
                <div style="font-size:10px; color:#92400e; font-weight:700;">+${r.increase_pct}%</div>
            </td>
            <td style="border:1px solid #cbd5e1; padding:4px 4px;">
                <span style="display:inline-block; ${basisBg} font-size:9.5px; padding:2px 6px; border-radius:4px; font-weight:700; line-height:1.3;">${_j27Esc(r.basis_bn)}</span>
            </td>
            <td class="no-print" style="border:1px solid #cbd5e1; padding:4px 4px;">
                <button type="button" onclick="printJan2027IncrementLetters('${_j27Esc(r.emp_id_en)}')" style="background:#ede9fe; color:#5b21b6; border:1px solid #c4b5fd; border-radius:4px; padding:3px 7px; font-size:10.5px; font-weight:700; cursor:pointer;" title="জানুয়ারী ২০২৭ ফরম-০৬ ইনক্রিমেন্ট চিঠি প্রিন্ট">📄 চিঠি</button>
            </td>
        </tr>`;
    });

    tbody.innerHTML = html;

    if (tfoot) {
        const filtPct = sumOld > 0 ? ((sumInc / sumOld) * 100).toFixed(2) : '0.00';
        tfoot.style.display = 'table-footer-group';
        tfoot.innerHTML = `<tr>
            <td colspan="4" style="border:1px solid #64748b; padding:7px 8px; text-align:right;">ফিল্টারকৃত মোট (${toBnNum(rows.length)} জন):</td>
            <td style="border:1px solid #64748b; padding:7px 5px; text-align:right;">৳ ${_j27Fmt(sumOld)}</td>
            <td colspan="2" style="border:1px solid #64748b; padding:7px 5px; font-size:10px; color:#475569;">নতুন মোট মূল বেতন: ৳ ${_j27Fmt(sumNewBasic)}</td>
            <td style="border:1px solid #64748b; padding:7px 5px; text-align:right; background:#bbf7d0; color:#14532d; font-size:12px;">৳ ${_j27Fmt(sumNew)}</td>
            <td style="border:1px solid #64748b;"></td>
            <td style="border:1px solid #64748b; padding:7px 5px; text-align:right; background:#fde68a; color:#92400e;">+৳ ${_j27Fmt(sumInc)} (+${filtPct}%)</td>
            <td colspan="2" style="border:1px solid #64748b;"></td>
        </tr>`;
    }
}

async function updateJan2027Override(empIdEn, patchObj) {
    try {
        const res = await fetch('/api/gazette-2027-increment/override', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({ emp_id_en: empIdEn }, patchObj))
        });
        const data = await res.json();
        if (data.success) {
            currentJan2027PlanData = data;
            renderJan2027IncrementUI();
        } else {
            alert(data.message || 'আপডেট করা যায়নি।');
        }
    } catch (e) {
        console.error('Override error:', e);
        alert('সার্ভারে সংরক্ষণ ব্যর্থ হয়েছে।');
    }
}

function downloadJan2027Excel() {
    window.location.href = '/api/gazette-2027-increment/export-excel';
}

async function applyJan2027IncrementToProfiles() {
    if (!currentJan2027PlanData || !currentJan2027PlanData.summary) {
        alert('আগে জানুয়ারী ২০২৭ ইনক্রিমেন্ট ডাটা লোড হতে দিন।');
        return;
    }
    const sm = currentJan2027PlanData.summary;
    const msg = `⚠️ নিশ্চিত করুন — জানুয়ারী ২০২৭ (গেজেট ২০২৬) মূল প্রোফাইলে কার্যকর করবেন?\n\n` +
        `• মোট ${sm.total_employees} জন প্রি-ডিসেম্বর ২০২৬ কর্মীর গ্রেড ও গ্রস বেতন আপডেট হবে।\n` +
        `• বর্তমান মোট বেতন: ৳ ${_j27Fmt(sm.current_total_gross)}\n` +
        `• নতুন মোট বেতন (জানুঃ ২০২৭): ৳ ${_j27Fmt(sm.new_total_gross)} (+৳ ${_j27Fmt(sm.total_increase)} / +${sm.total_increase_pct}%)\n` +
        `• নিরাপত্তা: পরিবর্তনের আগে স্বয়ংক্রিয়ভাবে ডাটাবেজের পূর্ণ ব্যাকআপ সংরক্ষিত হবে।\n\n` +
        `মনে রাখবেন: ডিসেম্বর ২০২৬ এর বেতন শিট তৈরি হয়ে থাকলে তবেই এটি ১লা জানুয়ারী ২০২৭ থেকে কার্যকর করুন।\nআপনি কি নিশ্চিতভাবে কার্যকর করতে চান?`;
    if (!confirm(msg)) return;

    try {
        const res = await fetch('/api/gazette-2027-increment/apply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ confirm: true })
        });
        const data = await res.json();
        if (data.success) {
            currentJan2027PlanData = data;
            renderJan2027IncrementUI();
            if (typeof fetchEmployees === 'function') await fetchEmployees();
            alert(data.message + (data.backup_path ? `\n\n🛡️ অটো-ব্যাকআপ সেভ হয়েছে:\n${data.backup_path}` : ''));
        } else {
            alert('ব্যর্থ হয়েছে: ' + (data.message || 'Unknown error'));
        }
    } catch (e) {
        console.error('Apply Jan 2027 error:', e);
        alert('সার্ভার যোগাযোগে সমস্যা হয়েছে।');
    }
}

function printJan2027ProposalSheet() {
    if (!currentJan2027PlanData) return;
    const rows = _getFilteredJan2027Rows();
    const sm = currentJan2027PlanData.summary || {};
    const secs = currentJan2027PlanData.sections || [];
    const secFilterVal = (document.getElementById('j27SectionFilter')?.value || '').trim();

    let secHtml = secs.map((s, i) => `
        <tr>
            <td>${i + 1}</td>
            <td style="text-align:left; font-weight:700;">${_j27Esc(s.section)}</td>
            <td>${s.count}</td>
            <td>${s.eligible_5pct}</td>
            <td style="text-align:right;">${_j27Fmt(s.current_gross)}</td>
            <td style="text-align:right; font-weight:700;">${_j27Fmt(s.new_gross)}</td>
            <td style="text-align:right; font-weight:700; color:#065f46;">+${_j27Fmt(s.increase)}</td>
            <td style="text-align:right;">+${s.increase_pct}%</td>
        </tr>`).join('');

    let sumOld = 0, sumNew = 0, sumInc = 0, sumBasic = 0;
    let empHtml = rows.map((r, i) => {
        sumOld += Number(r.old_gross || 0);
        sumNew += Number(r.final_new_gross || 0);
        sumInc += Number(r.increase_amount || 0);
        sumBasic += Number(r.new_basic || 0);
        return `<tr>
            <td>${i + 1}</td>
            <td style="font-weight:700;">${_j27Esc(r.emp_id_en)}</td>
            <td style="text-align:left;"><strong>${_j27Esc(r.name_en || r.name_bn)}</strong></td>
            <td style="text-align:left;">${_j27Esc(r.section_en)}</td>
            <td style="text-align:left;">${_j27Esc(r.designation_en)}</td>
            <td>${_j27Esc(r.joining_date_en || '—')}</td>
            <td>${r.eligible_5pct ? 'Yes' : 'No'}</td>
            <td style="text-align:right;">${_j27Fmt(r.old_gross)}</td>
            <td>${_j27Esc(r.mapped_grade)}</td>
            <td style="text-align:right;">${_j27Fmt(r.new_basic)}</td>
            <td style="text-align:right;">${_j27Fmt(r.new_hr)}</td>
            <td style="text-align:right;">3,230</td>
            <td style="text-align:right; font-weight:700; background:#ecfdf5;">${_j27Fmt(r.final_new_gross)}</td>
            <td style="text-align:right; font-weight:700; color:#92400e;">+${_j27Fmt(r.increase_amount)}</td>
            <td style="text-align:right;">+${r.increase_pct}%</td>
            <td style="text-align:right;">${r.new_ot_rate > 0 ? r.new_ot_rate.toFixed(2) : '—'}</td>
        </tr>`;
    }).join('');

    const filtPct = sumOld > 0 ? ((sumInc / sumOld) * 100).toFixed(2) : '0.00';
    const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><title>Jan 2027 Gazette Increment Proposal</title>
    <style>
        @page { size: A4 landscape; margin: 9mm 8mm; }
        body { font-family: 'Segoe UI', 'Hind Siliguri', Arial, sans-serif; color:#0f172a; margin:0; font-size:9.5px; }
        h2, h3, p { margin:0; }
        .hdr { text-align:center; border-bottom:2px solid #0f172a; padding-bottom:6px; margin-bottom:8px; }
        .hdr h2 { font-size:15px; letter-spacing:0.4px; }
        .hdr h3 { font-size:11.5px; color:#0f766e; margin-top:2px; }
        .hdr p { font-size:9px; color:#475569; margin-top:2px; }
        table { width:100%; border-collapse:collapse; margin-bottom:10px; }
        th, td { border:1px solid #94a3b8; padding:3.5px 4px; text-align:center; }
        th { background:#1e293b; color:#fff; font-size:9px; }
        tr:nth-child(even) td { background:#f8fafc; }
        .tot td { background:#dcfce7 !important; font-weight:800; border-top:1.5px solid #0f172a; }
        .sigs { display:flex; justify-content:space-between; margin-top:26px; page-break-inside:avoid; font-size:10px; text-align:center; }
        .sigs div { width:160px; border-top:1px solid #0f172a; padding-top:4px; font-weight:600; }
    </style></head><body>
    <div class="hdr">
        <h2>${_j27Esc(factorySettings.name_en || 'FAIR POLY LTD.')} (${_j27Esc(factorySettings.name_bn || 'ফেয়ার পলি লিঃ')})</h2>
        <h3>JANUARY 2027 SALARY INCREMENT & BANGLADESH GAZETTE 2026 ADJUSTMENT PROPOSAL${secFilterVal ? ' — ' + _j27Esc(secFilterVal).toUpperCase() : ''}</h3>
        <p>${_j27Esc(factorySettings.address_bn || '')} | Effective Date: 01 January 2027 | Bangladesh Gazette (Dec 12, 2026) — Clauses 4 & 13 | Allowances: Med 1,000 + TA 730 + Food 1,500 = 3,230 Tk</p>
    </div>
    ${!secFilterVal ? `<h4 style="margin:4px 0;">1. Section-wise Monthly Budget Summary</h4>
    <table><thead><tr><th>SL</th><th>Section</th><th>Emp</th><th>>=1Yr (5%)</th><th>Current Gross (Dec 26)</th><th>New Gross (Jan 27)</th><th>Monthly Increase</th><th>Inc %</th></tr></thead>
    <tbody>${secHtml}
    <tr class="tot"><td colspan="2" style="text-align:right;">GRAND TOTAL</td><td>${sm.total_employees}</td><td>${sm.eligible_5pct_count}</td><td style="text-align:right;">${_j27Fmt(sm.current_total_gross)}</td><td style="text-align:right;">${_j27Fmt(sm.new_total_gross)}</td><td style="text-align:right;">+${_j27Fmt(sm.total_increase)}</td><td style="text-align:right;">+${sm.total_increase_pct}%</td></tr>
    </tbody></table>` : ''}
    <h4 style="margin:6px 0 4px 0;">${!secFilterVal ? '2. ' : ''}Employee-wise January 2027 Increment & Gazette 2026 Breakdown (${rows.length} Employees)</h4>
    <table><thead><tr>
        <th>SL</th><th>Card</th><th>Employee Name</th><th>Section</th><th>Designation</th><th>Joining</th><th>5%</th>
        <th>Dec 26 Gross</th><th>2026 Grade</th><th>New Basic</th><th>New H/R</th><th>Allow</th><th>Jan 27 Gross</th><th>Inc (+Tk)</th><th>Inc %</th><th>OT Rate</th>
    </tr></thead><tbody>${empHtml}
    <tr class="tot"><td colspan="7" style="text-align:right;">TOTAL (${rows.length} Employees)</td><td style="text-align:right;">${_j27Fmt(sumOld)}</td><td>—</td><td style="text-align:right;">${_j27Fmt(sumBasic)}</td><td colspan="2"></td><td style="text-align:right;">${_j27Fmt(sumNew)}</td><td style="text-align:right;">+${_j27Fmt(sumInc)}</td><td style="text-align:right;">+${filtPct}%</td><td></td></tr>
    </tbody></table>
    <div class="sigs">
        <div>Prepared By (HR)</div>
        <div>Checked By (HR Manager)</div>
        <div>Accounts Manager</div>
        <div>Approved By (Managing Director)</div>
    </div></body></html>`;

    let iframe = document.getElementById('jan2027PrintFrame');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'jan2027PrintFrame';
        iframe.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0;';
        document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => { iframe.contentWindow.focus(); iframe.contentWindow.print(); }, 200);
}

function printJan2027IncrementLetters(singleCard) {
    if (!currentJan2027PlanData || !currentJan2027PlanData.rows) return;
    let list = [];
    if (singleCard) {
        const found = currentJan2027PlanData.rows.find(r => String(r.emp_id_en) === String(singleCard));
        if (found) list = [found];
    } else {
        list = _getFilteredJan2027Rows();
    }
    if (!list.length) {
        alert('প্রিন্ট করার মতো কোনো কর্মী পাওয়া যায়নি।');
        return;
    }

    const logoSrc = factorySettings.logo_data || '/static/img/default_logo.png';
    const facBn = _j27Esc(factorySettings.name_bn || 'ফেয়ার পলি লিঃ');
    const facEn = _j27Esc(factorySettings.name_en || 'FAIR POLY LTD.');
    const facAddr = _j27Esc(factorySettings.address_bn || 'কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।');
    const todayBn = getTodayBn();

    const pagesHtml = list.map((r, idx) => `
        <div class="inc-letter-page" style="${idx < list.length - 1 ? 'page-break-after:always;' : ''}">
            <div class="hdr">
                <img src="${logoSrc}" alt="Logo" onerror="this.style.display='none'">
                <div>
                    <h2>${facBn}</h2>
                    <h4>${facEn}</h4>
                    <p>${facAddr}</p>
                </div>
            </div>
            <div class="title">বাৎসরিক বেতন বৃদ্ধি ও বাংলাদেশ গেজেট ২০২৬ মজুরি সমন্বয় পত্র</div>
            <div class="meta-row">
                <div>
                    <p><strong>নামঃ</strong> ${_j27Esc(r.name_bn || r.name_en)} (${_j27Esc(r.name_en)})</p>
                    <p><strong>আই ডি নংঃ</strong> ${toBnNum(r.emp_id_en)} (${_j27Esc(r.emp_id_en)})</p>
                    <p><strong>পদবীঃ</strong> ${_j27Esc(r.designation_bn || r.designation_en)}</p>
                    <p><strong>সেকশনঃ</strong> ${_j27Esc(r.section_bn || r.section_en)}</p>
                </div>
                <div style="text-align:right;">
                    <p><strong>ইস্যু তারিখঃ</strong> ${todayBn}</p>
                    <p><strong>যোগদানের তারিখঃ</strong> ${_j27Esc(r.joining_date_bn || toBnNum(r.joining_date_en))}</p>
                    <p><strong>নতুন গ্রেড (গেজেট ২০২৬):</strong> ${_j27Esc(r.mapped_grade)}</p>
                    <p><strong>কার্যকর তারিখঃ</strong> ০১ জানুয়ারী, ২০২৭</p>
                </div>
            </div>
            <div class="subj">বিষয়ঃ বাংলাদেশ গেজেট ২০২৬ (১২ ডিসেম্বর ২০২৬) অনুযায়ী বেতন সমন্বয় ও বাৎসরিক ইনক্রিমেন্ট প্রসঙ্গে।</div>
            <p class="body-p">
                জনাব,<br>
                শুভেচ্ছা নিবেন। আপনার অবগতির জন্য জানানো যাচ্ছে যে, গণপ্রজাতন্ত্রী বাংলাদেশ সরকার কর্তৃক প্রকাশিত <strong>গার্মেন্টস শিল্পের নিম্নতম মজুরী গেজেট ২০২৬ (১২ ডিসেম্বর ২০২৬)</strong> এর বিধি ৪ ও বিধি ১৩ অনুযায়ী কর্তৃপক্ষ আপনার বেতন সমন্বয় ও বৃদ্ধি করার সিদ্ধান্ত গ্রহণ করেছে। আপনার পূর্ববর্তী ও নতুন বেতন কাঠামো নিম্নরূপ হবে, যাহা <strong>০১ জানুয়ারী, ২০২৭</strong> তারিখ হতে কার্যকর হবেঃ
            </p>
            <h4>১. পূর্ববর্তী বেতন কাঠামো (ডিসেম্বর ২০২৬ পর্যন্ত — গ্রেড: ${_j27Esc(r.old_grade || '—')}):</h4>
            <table>
                <thead><tr><th>মূল বেতন</th><th>বাড়ী ভাড়া (৫০%)</th><th>চিকিৎসা ভাতা</th><th>খাদ্য ভাতা</th><th>যাতায়াত ভাতা</th><th>সর্বমোট বেতন</th></tr></thead>
                <tbody><tr>
                    <td>${toBnNum(_j27Fmt(r.old_basic))} ৳</td>
                    <td>${toBnNum(_j27Fmt(r.old_hr))} ৳</td>
                    <td>${toBnNum(_j27Fmt(r.old_med))} ৳</td>
                    <td>${toBnNum(_j27Fmt(r.old_food))} ৳</td>
                    <td>${toBnNum(_j27Fmt(r.old_ta))} ৳</td>
                    <td><strong>${toBnNum(_j27Fmt(r.old_gross))} ৳</strong></td>
                </tr></tbody>
            </table>
            <h4>২. জানুয়ারী ২০২৭ হতে কার্যকর নতুন বেতন কাঠামো (বাংলাদেশ গেজেট ২০২৬ — গ্রেড: ${_j27Esc(r.mapped_grade)}):</h4>
            <table class="new-tbl">
                <thead><tr><th>নতুন মূল বেতন</th><th>নতুন বাড়ী ভাড়া (৫০%)</th><th>চিকিৎসা ভাতা</th><th>খাদ্য ভাতা</th><th>যাতায়াত ভাতা</th><th>নতুন সর্বমোট বেতন</th></tr></thead>
                <tbody><tr>
                    <td><strong>${toBnNum(_j27Fmt(r.new_basic))} ৳</strong></td>
                    <td><strong>${toBnNum(_j27Fmt(r.new_hr))} ৳</strong></td>
                    <td>${toBnNum(_j27Fmt(r.new_med))} ৳</td>
                    <td>${toBnNum(_j27Fmt(r.new_food))} ৳</td>
                    <td>${toBnNum(_j27Fmt(r.new_ta))} ৳</td>
                    <td class="grand"><strong>${toBnNum(_j27Fmt(r.final_new_gross))} ৳</strong></td>
                </tr></tbody>
            </table>
            <div class="inc-pill">
                মোট মাসিক বেতন বৃদ্ধিঃ <strong>+ ${toBnNum(_j27Fmt(r.increase_amount))} টাকা (+${toBnNum(r.increase_pct)}%)</strong> &nbsp;|&nbsp;
                ভিত্তিঃ ${_j27Esc(r.basis_bn)} &nbsp;|&nbsp;
                নতুন ওটি হারঃ <strong>${r.new_ot_rate > 0 ? toBnNum(r.new_ot_rate.toFixed(2)) + ' টাকা/ঘণ্টা' : 'প্রযোজ্য নয়'}</strong>
            </div>
            <p class="body-p">
                আশা করি আপনি পূর্বের ন্যায় আপনার কর্মদক্ষতা, নিষ্ঠা, নিয়মানুবর্তিতা ও শৃংখলা বজায় রেখে প্রতিষ্ঠানের সার্বিক উৎপাদন ও মান উন্নয়নে সচেষ্ট ভূমিকা পালন করবেন।
            </p>
            <div class="sigs">
                <div>কর্মীর স্বাক্ষর ও তারিখ</div>
                <div>ম্যানেজার<br>(এইচ.আর এন্ড কমপ্লায়েন্স)</div>
                <div>মহাব্যবস্থাপক / ব্যবস্থাপনা পরিচালক<br>${facBn}</div>
            </div>
        </div>
    `).join('');

    const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><title>Jan 2027 Increment Letters</title>
    <style>
        @page { size: A4 portrait; margin: 14mm 14mm; }
        body { font-family: 'Hind Siliguri', 'SolaimanLipi', 'Segoe UI', Arial, sans-serif; color:#0f172a; margin:0; font-size:12.5px; line-height:1.55; }
        .inc-letter-page { padding:4px 0; }
        .hdr { display:flex; align-items:center; justify-content:center; gap:14px; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:14px; text-align:center; }
        .hdr img { width:52px; height:52px; object-fit:contain; }
        .hdr h2 { margin:0; font-size:20px; }
        .hdr h4 { margin:0; font-size:13px; color:#334155; }
        .hdr p { margin:2px 0 0 0; font-size:11.5px; color:#475569; }
        .title { text-align:center; font-size:15px; font-weight:800; text-decoration:underline; margin-bottom:16px; color:#0f172a; }
        .meta-row { display:flex; justify-content:space-between; gap:16px; margin-bottom:14px; }
        .meta-row p { margin:2px 0; }
        .subj { background:#f1f5f9; border-left:4px solid #0f766e; padding:7px 10px; font-weight:700; margin-bottom:12px; }
        .body-p { text-align:justify; margin:10px 0; }
        h4 { margin:14px 0 6px 0; font-size:12.5px; color:#0f172a; }
        table { width:100%; border-collapse:collapse; margin-bottom:10px; font-size:12px; text-align:center; }
        th, td { border:1px solid #475569; padding:7px 5px; }
        th { background:#e2e8f0; font-weight:700; }
        .new-tbl th { background:#0f766e; color:#fff; }
        .new-tbl .grand { background:#dcfce7; color:#14532d; font-size:14px; }
        .inc-pill { background:#fffbeb; border:1px solid #f59e0b; border-radius:6px; padding:8px 12px; margin:12px 0; font-size:12px; color:#92400e; text-align:center; }
        .sigs { display:flex; justify-content:space-between; margin-top:64px; text-align:center; font-size:11.5px; }
        .sigs div { width:180px; border-top:1px solid #0f172a; padding-top:5px; font-weight:600; }
    </style></head><body>${pagesHtml}</body></html>`;

    let iframe = document.getElementById('jan2027LetterPrintFrame');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'jan2027LetterPrintFrame';
        iframe.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0;';
        document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => { iframe.contentWindow.focus(); iframe.contentWindow.print(); }, 220);
}
