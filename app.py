import os
import sys
import sqlite3
import webbrowser
import threading
import io
import json
import re
import calendar
from datetime import datetime, date, timedelta, timezone, time as datetime_time
from flask import Flask, render_template, request, jsonify, send_file

BD_TZ = timezone(timedelta(hours=6))
CLOUD_RENDER_URL = os.environ.get('FAIRPOLY_CLOUD_URL', 'https://fair-poly-hr-system.onrender.com').rstrip('/')
CLOUD_SYNC_KEY = os.environ.get('FAIRPOLY_SYNC_KEY', 'fairpoly-zk-sync-2026-cgza214460026')
online_publish_lock = threading.Lock()

def bd_now():
    """Always return Bangladesh local time (UTC+6) as naive datetime (fixes UTC offset on Render)."""
    return datetime.now(BD_TZ).replace(tzinfo=None)

app = Flask(__name__)
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0
app.config['TEMPLATES_AUTO_RELOAD'] = True
DB_PATH = os.path.join(os.path.dirname(__file__), 'personal_files.db')

from policies_training import policies_bp, init_policies_training_db
app.register_blueprint(policies_bp)
try:
    init_policies_training_db()
except Exception as _pt_e:
    print("Policies/Training DB init warning:", _pt_e)

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    # Factory Settings Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS factory_settings (
        id INTEGER PRIMARY KEY,
        name_bn TEXT,
        name_en TEXT,
        address_bn TEXT,
        address_en TEXT,
        phone TEXT,
        logo_data TEXT,
        hr_head_title TEXT
    )
    ''')

    cursor.execute('SELECT COUNT(*) FROM factory_settings')
    if cursor.fetchone()[0] == 0:
        cursor.execute('''
        INSERT INTO factory_settings (
            id, name_bn, name_en, address_bn, address_en, phone, logo_data, hr_head_title
        ) VALUES (
            1,
            'ফেয়ার পলি লিঃ',
            'FAIR POLY LTD.',
            'কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।',
            'Kandi Boliarpur, Horindhora, Hemayetpur, Savar, Dhaka.',
            '০১৭৭৭-৬৭৬৫২৬, ০১৮১৬-৩৭২৮৪৮',
            '',
            'ব্যবস্থাপক (প্রশাসন, মানবসম্পদ ও কমপ্লায়েন্স)'
        )
        ''')

    # Employees Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        emp_id_en TEXT,
        emp_id_bn TEXT,
        name_bn TEXT,
        name_en TEXT,
        father_bn TEXT,
        father_en TEXT,
        father_occ TEXT,
        mother_bn TEXT,
        mother_occ TEXT,
        spouse_bn TEXT,
        spouse_occ TEXT,
        joining_date_bn TEXT,
        joining_date_en TEXT,
        designation_bn TEXT,
        designation_en TEXT,
        grade TEXT,
        gross_salary REAL,
        section_bn TEXT,
        section_en TEXT,
        line_no TEXT,
        perm_village_bn TEXT,
        perm_post_bn TEXT,
        perm_thana_bn TEXT,
        perm_dist_bn TEXT,
        pres_village_bn TEXT,
        pres_village_en TEXT,
        pres_post_bn TEXT,
        pres_thana_bn TEXT,
        pres_dist_bn TEXT,
        dob TEXT,
        religion TEXT,
        nationality TEXT,
        nid_no TEXT,
        marital_status TEXT,
        children_count TEXT,
        education TEXT,
        experience_years TEXT,
        prev_company TEXT,
        emergency_mobile TEXT,
        height_feet TEXT,
        height_inch TEXT,
        weight_kg TEXT,
        id_mark TEXT,
        blood_group TEXT,
        increment_pct REAL DEFAULT 9.0,
        increment_effective TEXT,
        worker_photo TEXT,
        nominee_photo TEXT,
        leave_cl_taken TEXT DEFAULT '২',
        leave_sl_taken TEXT DEFAULT '৩',
        leave_el_taken TEXT DEFAULT '০',
        leave_start_date TEXT,
        leave_end_date TEXT,
        leave_reason TEXT,
        notice_type TEXT DEFAULT 'none',
        notice_absent_date TEXT,
        notice_issue_date TEXT,
        notice_tracking_no TEXT,
        separation_date TEXT,
        separation_reason TEXT DEFAULT 'স্বেচ্ছায় ইস্তফা',
        last_month_days INTEGER DEFAULT 15,
        el_balance_days INTEGER DEFAULT 18,
        notice_pay_days INTEGER DEFAULT 0,
        settlement_deduction REAL DEFAULT 0,
        appraisal_scores TEXT,
        leave_records TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    conn.commit()

    # Migration check for existing databases
    cursor.execute("PRAGMA table_info(employees)")
    cols = [row[1] for row in cursor.fetchall()]
    new_cols = [
        ('worker_photo', 'TEXT'),
        ('nominee_photo', 'TEXT'),
        ('leave_cl_taken', "TEXT DEFAULT '২'"),
        ('leave_sl_taken', "TEXT DEFAULT '৩'"),
        ('leave_el_taken', "TEXT DEFAULT '০'"),
        ('leave_start_date', 'TEXT'),
        ('leave_end_date', 'TEXT'),
        ('leave_reason', 'TEXT'),
        ('notice_type', "TEXT DEFAULT 'none'"),
        ('notice_absent_date', 'TEXT'),
        ('notice_issue_date', 'TEXT'),
        ('notice_tracking_no', 'TEXT'),
        ('separation_date', 'TEXT'),
        ('separation_reason', "TEXT DEFAULT 'স্বেচ্ছায় ইস্তফা'"),
        ('last_month_days', 'INTEGER DEFAULT 15'),
        ('el_balance_days', 'INTEGER DEFAULT 18'),
        ('notice_pay_days', 'INTEGER DEFAULT 0'),
        ('settlement_deduction', 'REAL DEFAULT 0'),
        ('appraisal_scores', 'TEXT'),
        ('leave_records', 'TEXT'),
        ('rfid_card_no', 'TEXT'),
        ('gender', "TEXT DEFAULT ''"),
        ('gazette_year', "TEXT DEFAULT ''")
    ]
    for col_name, col_type in new_cols:
        if col_name not in cols:
            try:
                cursor.execute(f"ALTER TABLE employees ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass
    # Auto-backfill blank gender values cleanly for existing workers (never overwrites saved values)
    try:
        cursor.execute("SELECT id, name_bn, name_en, gender FROM employees WHERE gender IS NULL OR TRIM(gender) = ''")
        blank_g = cursor.fetchall()
        if blank_g:
            f_hints = ('মোসাঃ', 'মোছাঃ', 'মোসাম্মৎ', 'বেগম', 'আক্তার', 'আকতার', 'খাতুন', 'সুলতানা', 'পারভীন',
                       'পারভিন', 'ফাতেমা', 'নাজমা', 'সালমা', 'রানী', 'রানি', 'দেবী', 'ইয়াসমিন', 'ইয়াসমিন',
                       'জান্নাত', 'নাসরিন', 'রুবিনা', 'শিরিন', 'সাবিনা', 'তাসলিমা', 'রোকেয়া', 'রোকেয়া', 'সুমাইয়া',
                       'mst', 'mrs', 'ms.', 'miss', 'begum', 'akter', 'akhter', 'khatun', 'sultana', 'parvin',
                       'parveen', 'fatema', 'fatima', 'nazma', 'salma', 'rani', 'devi', 'yasmin', 'sony das')
            for r_id, r_bn, r_en, _ in blank_g:
                combo = f"{r_bn or ''} {r_en or ''}".lower()
                g_val = 'মহিলা' if any(h in combo for h in f_hints) else 'পুরুষ'
                cursor.execute("UPDATE employees SET gender = ? WHERE id = ?", (g_val, r_id))
    except Exception:
        pass
    conn.commit()

    # Seed sample employees if empty
    cursor.execute('SELECT COUNT(*) FROM employees')
    count = cursor.fetchone()[0]
    if count == 0:
        cursor.execute('''
        INSERT INTO employees (
            emp_id_en, emp_id_bn, name_bn, name_en, father_bn, father_en, father_occ,
            mother_bn, mother_occ, spouse_bn, spouse_occ, joining_date_bn, joining_date_en,
            designation_bn, designation_en, grade, gross_salary, section_bn, section_en,
            line_no, perm_village_bn, perm_post_bn, perm_thana_bn, perm_dist_bn,
            pres_village_bn, pres_village_en, pres_post_bn, pres_thana_bn, pres_dist_bn,
            dob, religion, nationality, nid_no, marital_status, children_count,
            education, experience_years, prev_company, emergency_mobile,
            height_feet, height_inch, weight_kg, id_mark, blood_group,
            increment_pct, increment_effective, separation_date
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?
        )
        ''', (
            '1690', '১৬৯০', 'মোঃ সেলিম মিয়া', 'Md. Salim Miah', 'মোঃ আবু তালেব', 'Md. Abu Taleb', 'কৃষক',
            'মোছাঃ ছামিনা বেগম', 'গৃহিনী', '', '', '০৬.০৯.২০২৬', '2023-08-02',
            'হেলপার', 'Helper', '৫', 12500, 'ক্রোসেড', 'Crosed',
            '০১', 'নখরপাড়া', 'পীরগঞ্জ', 'পীরগঞ্জ', 'রংপুর',
            'হরিণধরা', 'Horindhora', 'হেমায়েতপুর', 'সাভার', 'ঢাকা',
            '1999-10-22', 'ইসলাম', 'বাংলাদেশী', '6480288916', 'অবিবাহিত', '০',
            '৮ম শ্রেণী', '০', '', '01712345678',
            '৫', '৪', '৫৮', 'নাই', 'B+',
            9.0, 'সেপ্টেম্বর, ২০২৬', '2026-10-08'
        ))

        cursor.execute('''
        INSERT INTO employees (
            emp_id_en, emp_id_bn, name_bn, name_en, father_bn, father_en, father_occ,
            mother_bn, mother_occ, spouse_bn, spouse_occ, joining_date_bn, joining_date_en,
            designation_bn, designation_en, grade, gross_salary, section_bn, section_en,
            line_no, perm_village_bn, perm_post_bn, perm_thana_bn, perm_dist_bn,
            pres_village_bn, pres_village_en, pres_post_bn, pres_thana_bn, pres_dist_bn,
            dob, religion, nationality, nid_no, marital_status, children_count,
            education, experience_years, prev_company, emergency_mobile,
            height_feet, height_inch, weight_kg, id_mark, blood_group,
            increment_pct, increment_effective, separation_date
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?
        )
        ''', (
            '1657', '১৬৫৭', 'মোঃ মেজবাহুল ইসলাম', 'Md. Mezbahul Islam', 'মোঃ নুরুল ইসলাম', 'Md. Nurul Islam', 'ব্যবসায়ী',
            'মোছাঃ রহিমা বেগম', 'গৃহিনী', '', '', '০৬.০৯.২০২৫', '2022-09-06',
            'হেলপার', 'Helper', '৫', 12500, 'জ্যাকার্ড', 'Jacquard',
            '০২', 'কান্দি বলিয়ারপুর', 'হেমায়েতপুর', 'সাভার', 'ঢাকা',
            'হরিণধরা', 'Horindhora', 'হেমায়েতপুর', 'সাভার', 'ঢাকা',
            '2001-05-15', 'ইসলাম', 'বাংলাদেশী', '5523419876', 'অবিবাহিত', '০',
            'এসএসসি', '১', 'আল-আমিন টেক্সটাইল', '01819876543',
            '৫', '৫', '৬০', 'তিলক চিহ্ন', '',
            9.0, 'সেপ্টেম্বর, ২০২৬', '2026-10-08'
        ))

        cursor.execute('''
        INSERT INTO employees (
            emp_id_en, emp_id_bn, name_bn, name_en, father_bn, father_en, father_occ,
            mother_bn, mother_occ, spouse_bn, spouse_occ, joining_date_bn, joining_date_en,
            designation_bn, designation_en, grade, gross_salary, section_bn, section_en,
            line_no, perm_village_bn, perm_post_bn, perm_thana_bn, perm_dist_bn,
            pres_village_bn, pres_village_en, pres_post_bn, pres_thana_bn, pres_dist_bn,
            dob, religion, nationality, nid_no, marital_status, children_count,
            education, experience_years, prev_company, emergency_mobile,
            height_feet, height_inch, weight_kg, id_mark, blood_group,
            increment_pct, increment_effective, separation_date
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?
        )
        ''', (
            '1341', '১৩৪১', 'মোঃ নুর ইসলাম', 'Md. Nur Islam', 'মোঃ আব্দুল হামিদ', 'Md. Abdul Hamid', 'কৃষক',
            'মোছাঃ ফাতেমা খাতুন', 'গৃহিনী', 'মোছাঃ সুমি আক্তার', 'গৃহিনী', '০৬.১১.২০১৯', '2019-11-06',
            'অপারেটর', 'Operator', '৩', 13550, 'কার্টুন', 'Cartoon',
            '০৩', 'চরভদ্রাসন', 'ফরিদপুর', 'ফরিদপুর সদর', 'ফরিদপুর',
            'হরিণধরা', 'Horindhora', 'হেমায়েতপুর', 'সাভার', 'ঢাকা',
            '1995-02-10', 'ইসলাম', 'বাংলাদেশী', '19952938475', 'বিবাহিত', '১',
            'দাখিল', '৪', 'ফেয়ার পলি লিঃ', '01911223344',
            '৫', '৬', '৬৫', 'ডান হাতে কাটা দাগ', 'O+',
            5.0, 'ডিসেম্বর, ২০২৬', '2026-10-08'
        ))
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS gazette_2027_increments (
        emp_id_en TEXT PRIMARY KEY,
        mapped_grade TEXT DEFAULT '',
        custom_gross REAL,
        include_5pct INTEGER DEFAULT 1,
        note TEXT DEFAULT '',
        prev_gross_snapshot REAL,
        prev_grade_snapshot TEXT DEFAULT '',
        applied_at TEXT DEFAULT '',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS biometric_punches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        emp_pin TEXT NOT NULL,
        punch_time TEXT NOT NULL,
        punch_date TEXT NOT NULL,
        source TEXT DEFAULT 'device_lan',
        device_ip TEXT DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(emp_pin, punch_time)
    )
    ''')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_biometric_punches_date ON biometric_punches(punch_date)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_biometric_punches_pin_time ON biometric_punches(emp_pin, punch_time)')

    cursor.execute('''
    CREATE TABLE IF NOT EXISTS manual_attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        emp_id TEXT NOT NULL,
        att_date TEXT NOT NULL,
        shift_type TEXT DEFAULT 'Day',
        in_time TEXT DEFAULT '',
        out_time TEXT DEFAULT '',
        is_friday_duty INTEGER DEFAULT 0,
        ot_hours_override REAL,
        note TEXT DEFAULT '',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(emp_id, att_date)
    )
    ''')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_manual_att_date ON manual_attendance(att_date)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_manual_att_emp_date ON manual_attendance(emp_id, att_date)')

    cursor.execute('''
    CREATE TABLE IF NOT EXISTS pending_zk_transfers (
        emp_id TEXT PRIMARY KEY,
        queued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')

    cursor.execute('''
    CREATE TABLE IF NOT EXISTS factory_holidays (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        holiday_date TEXT NOT NULL UNIQUE,
        title_bn TEXT NOT NULL,
        title_en TEXT DEFAULT '',
        category TEXT DEFAULT 'govt',
        notes TEXT DEFAULT '',
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_factory_holidays_date ON factory_holidays(holiday_date)')

    # Migration for ZKTeco device IP/Port in factory_settings
    cursor.execute("PRAGMA table_info(factory_settings)")
    fs_cols = [row[1] for row in cursor.fetchall()]
    if 'zk_device_ip' not in fs_cols:
        try:
            cursor.execute("ALTER TABLE factory_settings ADD COLUMN zk_device_ip TEXT DEFAULT '192.168.0.199'")
        except Exception:
            pass
    if 'zk_device_port' not in fs_cols:
        try:
            cursor.execute("ALTER TABLE factory_settings ADD COLUMN zk_device_port INTEGER DEFAULT 4370")
        except Exception:
            pass
    conn.commit()
    conn.close()

init_db()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/factory', methods=['GET', 'POST'])
def factory_settings():
    conn = get_db()
    cursor = conn.cursor()
    if request.method == 'POST':
        data = request.json or {}
        cursor.execute('''
        UPDATE factory_settings SET 
            name_bn = ?, name_en = ?, address_bn = ?, address_en = ?, 
            phone = ?, logo_data = ?, hr_head_title = ?
        WHERE id = 1
        ''', (
            data.get('name_bn', ''), data.get('name_en', ''),
            data.get('address_bn', ''), data.get('address_en', ''),
            data.get('phone', ''), data.get('logo_data', ''),
            data.get('hr_head_title', '')
        ))
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': 'Factory settings updated'})
    else:
        cursor.execute('SELECT * FROM factory_settings WHERE id = 1')
        row = cursor.fetchone()
        conn.close()
        return jsonify({'success': True, 'settings': dict(row) if row else {}})

@app.route('/api/employees', methods=['GET'])
def get_employees():
    query = request.args.get('q', '').strip()
    section = request.args.get('section', '').strip()
    conn = get_db()
    cursor = conn.cursor()
    sql = 'SELECT * FROM employees WHERE 1=1'
    params = []
    if query:
        search = f'%{query}%'
        sql += ' AND (name_bn LIKE ? OR name_en LIKE ? OR emp_id_en LIKE ? OR emp_id_bn LIKE ? OR section_bn LIKE ? OR section_en LIKE ?)'
        params.extend([search, search, search, search, search, search])
    if section and section.lower() != 'all':
        sql += ' AND (LOWER(TRIM(section_en)) = LOWER(TRIM(?)) OR LOWER(TRIM(section_bn)) = LOWER(TRIM(?)))'
        params.extend([section, section])
    sql += ' ORDER BY id DESC'
    cursor.execute(sql, params)
    rows = cursor.fetchall()
    employees = [dict(r) for r in rows]
    conn.close()
    return jsonify({'success': True, 'employees': employees})

@app.route('/api/employees/<int:emp_id>', methods=['GET'])
def get_employee(emp_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM employees WHERE id = ?', (emp_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return jsonify({'success': True, 'employee': dict(row)})
    return jsonify({'success': False, 'message': 'Employee not found'}), 404

ALL_FIELDS = [
    'emp_id_en', 'emp_id_bn', 'name_bn', 'name_en', 'father_bn', 'father_en', 'father_occ',
    'mother_bn', 'mother_occ', 'spouse_bn', 'spouse_occ', 'joining_date_bn', 'joining_date_en',
    'designation_bn', 'designation_en', 'grade', 'gross_salary', 'section_bn', 'section_en',
    'line_no', 'perm_village_bn', 'perm_post_bn', 'perm_thana_bn', 'perm_dist_bn',
    'pres_village_bn', 'pres_village_en', 'pres_post_bn', 'pres_thana_bn', 'pres_dist_bn',
    'dob', 'gender', 'religion', 'nationality', 'nid_no', 'marital_status', 'children_count',
    'education', 'experience_years', 'prev_company', 'emergency_mobile',
    'height_feet', 'height_inch', 'weight_kg', 'id_mark', 'blood_group',
    'increment_pct', 'increment_effective', 'worker_photo', 'nominee_photo',
    'leave_cl_taken', 'leave_sl_taken', 'leave_el_taken', 'leave_start_date', 'leave_end_date', 'leave_reason',
    'notice_type', 'notice_absent_date', 'notice_issue_date', 'notice_tracking_no',
    'separation_date', 'separation_reason', 'last_month_days', 'el_balance_days', 'notice_pay_days',
    'settlement_deduction', 'appraisal_scores', 'leave_records', 'rfid_card_no', 'gazette_year'
]

def sanitize_emp_field(key, val):
    if not isinstance(val, str) or not val:
        return val
    if key in ('worker_photo', 'leave_records'):
        return val
    cleaned = re.sub(r'[\r\n]+', ' ', val).strip()
    return re.sub(r'\s+', ' ', cleaned)

@app.route('/api/employees', methods=['POST'])
def create_employee():
    data = request.json or {}
    vals = [sanitize_emp_field(f, data.get(f, '')) for f in ALL_FIELDS]
    conn = get_db()
    cursor = conn.cursor()
    placeholders = ', '.join(['?'] * len(ALL_FIELDS))
    columns = ', '.join(ALL_FIELDS)
    cursor.execute(f'INSERT INTO employees ({columns}) VALUES ({placeholders})', vals)
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'id': new_id, 'message': 'Employee saved successfully'})

@app.route('/api/employees/<int:emp_id>', methods=['PUT'])
def update_employee(emp_id):
    data = request.json or {}
    set_clause = ', '.join([f'{f} = ?' for f in ALL_FIELDS])
    vals = [sanitize_emp_field(f, data.get(f, '')) for f in ALL_FIELDS]
    vals.append(emp_id)
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(f'UPDATE employees SET {set_clause} WHERE id = ?', vals)
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'Employee updated successfully'})

@app.route('/api/employees/<int:emp_id>', methods=['DELETE'])
def delete_employee(emp_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM employees WHERE id = ?', (emp_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'Employee deleted successfully'})

@app.route('/api/qrcode')
def get_qrcode():
    import qrcode
    text = request.args.get('text', 'Fair Poly Ltd.')
    # Ultra-clear high resolution QR Code with High error correction (H: 30% error recovery)
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=8,
        border=2,
    )
    qr.add_data(text)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    return send_file(buf, mimetype='image/png')


def to_en_digits(s):
    if not s:
        return ''
    bn = '০১২৩৪৫৬৭৮৯'
    en = '0123456789'
    res = ''
    for ch in str(s):
        idx = bn.find(ch)
        res += en[idx] if idx != -1 else ch
    return res

def parse_date_flexible(val):
    if not val:
        return None
    val_clean = to_en_digits(str(val)).strip()
    for fmt in ('%Y-%m-%d', '%d.%m.%Y', '%d/%m/%Y', '%d-%m-%Y'):
        try:
            return datetime.strptime(val_clean, fmt).date()
        except ValueError:
            pass
    m = re.search(r'(\d{1,4})[./\-](\d{1,2})[./\-](\d{1,4})', val_clean)
    if m:
        parts = [int(p) for p in m.groups()]
        if parts[0] > 1000:
            return datetime(parts[0], parts[1], parts[2]).date()
        elif parts[2] > 1000:
            return datetime(parts[2], parts[1], parts[0]).date()
    return None

def get_employee_leave_dates(leave_records_raw, cl=0, sl=0, el=0, start_date_raw=None):
    leave_dates = {}
    records = []
    if leave_records_raw:
        try:
            if isinstance(leave_records_raw, str):
                records = json.loads(leave_records_raw)
            elif isinstance(leave_records_raw, list):
                records = leave_records_raw
        except Exception:
            records = []
    
    if records:
        for r in records:
            if not isinstance(r, dict):
                continue
            l_type = str(r.get('type') or 'CL').strip().upper()
            days = 0
            try:
                days = int(float(to_en_digits(str(r.get('days', 1)))))
            except Exception:
                days = 1
            start_d = parse_date_flexible(r.get('startIso') or r.get('start') or r.get('dateBn') or r.get('date'))
            end_d = parse_date_flexible(r.get('endIso') or r.get('end'))
            if start_d and end_d and end_d >= start_d:
                cur = start_d
                max_span = min((end_d - start_d).days + 1, 180)
                for _ in range(max_span):
                    leave_dates[cur] = l_type
                    cur += timedelta(days=1)
            elif start_d:
                assigned_count = 0
                cur = start_d
                max_iter = max(days * 3, 30)
                iterations = 0
                while assigned_count < max(1, days) and iterations < max_iter:
                    if cur.weekday() != 4: # Not Friday
                        leave_dates[cur] = l_type
                        assigned_count += 1
                    cur += timedelta(days=1)
                    iterations += 1
    else:
        tot_days = 0
        try:
            tot_days = int(to_en_digits(str(cl or 0))) + int(to_en_digits(str(sl or 0))) + int(to_en_digits(str(el or 0)))
        except Exception:
            tot_days = 0
        if tot_days > 0 and start_date_raw:
            start_d = parse_date_flexible(start_date_raw)
            if start_d:
                l_type = 'CL' if int(to_en_digits(str(cl or 0))) > 0 else ('SL' if int(to_en_digits(str(sl or 0))) > 0 else 'EL')
                assigned_count = 0
                cur = start_d
                iterations = 0
                while assigned_count < tot_days and iterations < max(tot_days * 3, 30):
                    if cur.weekday() != 4:
                        leave_dates[cur] = l_type
                        assigned_count += 1
                    cur += timedelta(days=1)
                    iterations += 1
    return leave_dates

@app.route('/api/attendance/upload', methods=['POST'])
def upload_attendance():
    """
    Accepts ZKTeco CSV or Excel file (.xlsx), parses monthly summary or punches,
    computes present, absent, leave, holiday, overtime hours, and computes full payroll
    according to Bangladesh Labour Law 2006 and RMG Gazette 2023.
    """
    if 'file' not in request.files:
        return jsonify({'success': False, 'error': 'ফাইল নির্বাচন করা হয়নি'}), 400
    file = request.files['file']
    if not file.filename:
        return jsonify({'success': False, 'error': 'কোন ফাইল পাওয়া যায়নি'}), 400

    month_str = request.form.get('month', 'October 2026')
    days_in_month = int(request.form.get('days_in_month', 31))
    year, month, month_str_parsed, ym_str = parse_month_param(month_str)

    filename_lower = file.filename.lower()
    emp_matrix = [] # list of dicts for matrix rows: card, name, section, post, ot_hours, present, absent, leave, holiday, days_in_month

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary, leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date FROM employees")
    db_emps = {str(row[0]).strip(): {
        'emp_id': str(row[0]).strip(),
        'name_en': row[1] or '',
        'name_bn': row[2] or '',
        'designation': row[3] or row[4] or 'Worker',
        'section': row[5] or 'Production',
        'grade': str(row[6] or '4'),
        'gross': float(row[7]) if row[7] else 12500.0,
        'leave_records': row[8],
        'leave_cl': row[9],
        'leave_sl': row[10],
        'leave_el': row[11],
        'leave_start': row[12]
    } for row in cursor.fetchall() if row[0]}

    def normalize_sec(s):
        s_low = str(s or '').lower().strip()
        if 'catoon' in s_low or 'cartoon' in s_low:
            return 'Cartoon'
        elif 'jacquard' in s_low:
            return 'Jacquard'
        elif 'poly' in s_low:
            return 'Poly'
        elif 'crochet' in s_low:
            return 'Crochet'
        elif 'factory' in s_low:
            return 'Factory staff'
        elif 'head' in s_low or 'office' in s_low:
            return 'Head Office'
        return s or 'Production'

    # Check if uploaded file is Excel (.xlsx)
    if filename_lower.endswith('.xlsx') or filename_lower.endswith('.xls'):
        try:
            import openpyxl
            wb = openpyxl.load_workbook(file.stream, data_only=True)
            section_sheet_names = ['HO. STAFF', 'F. STAFF', 'CATOON', 'POLY', 'CROCHET', 'JACQUARD']
            sheets_to_process = [s for s in section_sheet_names if s in wb.sheetnames]
            
            # If standard 6 section sheets exist:
            if sheets_to_process:
                for sname in sheets_to_process:
                    s = wb[sname]
                    for r in range(2, s.max_row + 1):
                        c2 = s.cell(r, 2).value
                        name_val = s.cell(r, 3).value
                        if c2 is not None and str(c2).strip() != '':
                            card = str(int(float(c2))) if isinstance(c2, (int, float)) else str(c2).strip()
                            sec = normalize_sec(s.cell(r, 5).value)
                            post = str(s.cell(r, 6).value or '').strip().replace('\n', ' ')
                            ot_hr = float(s.cell(r, 38).value or 0.0)
                            p_days = int(float(s.cell(r, 39).value or 0))
                            a_days = int(float(s.cell(r, 40).value or 0))
                            l_days = int(float(s.cell(r, 41).value or 0))
                            wh_days = int(float(s.cell(r, 42).value or 5))
                            mont = int(float(s.cell(r, 44).value or days_in_month))
                            emp_matrix.append({
                                'card_no': card,
                                'name_file': name_val,
                                'section': sec,
                                'post': post,
                                'ot_hours': ot_hr,
                                'present': p_days,
                                'absent': a_days,
                                'leave': l_days,
                                'holiday': wh_days,
                                'days_in_month': mont
                            })
            elif 'OT_SHEET' in wb.sheetnames:
                s = wb['OT_SHEET']
                for r in range(2, s.max_row + 1):
                    c2 = s.cell(r, 2).value
                    name_val = s.cell(r, 3).value
                    if c2 is not None and str(c2).strip() != '':
                        card = str(int(float(c2))) if isinstance(c2, (int, float)) else str(c2).strip()
                        sec = normalize_sec(s.cell(r, 5).value)
                        post = str(s.cell(r, 6).value or '').strip().replace('\n', ' ')
                        ot_hr = float(s.cell(r, 38).value or 0.0)
                        p_days = int(float(s.cell(r, 39).value or 0))
                        a_days = int(float(s.cell(r, 40).value or 0))
                        l_days = int(float(s.cell(r, 41).value or 0))
                        wh_days = int(float(s.cell(r, 42).value or 5))
                        mont = int(float(s.cell(r, 44).value or days_in_month))
                        emp_matrix.append({
                            'card_no': card,
                            'name_file': name_val,
                            'section': sec,
                            'post': post,
                            'ot_hours': ot_hr,
                            'present': p_days,
                            'absent': a_days,
                            'leave': l_days,
                            'holiday': wh_days,
                            'days_in_month': mont
                        })
        except Exception as ex:
            return jsonify({'success': False, 'error': f'এক্সেল ফাইল প্রসেস করতে সমস্যাঃ {str(ex)}'}), 400

    else:
        # CSV Handling
        content = file.stream.read().decode('utf-8-sig', errors='replace')
        import csv
        reader = list(csv.reader(io.StringIO(content)))
        
        # Check if CSV is matrix format (contains 'Total OT Hour' or 'Present Days')
        is_matrix_csv = any('Total OT Hour' in r or 'Present Days' in r for r in reader[:3])
        if is_matrix_csv:
            for r in reader[1:]:
                if not r or len(r) < 40:
                    continue
                c2 = r[1].strip()
                if not c2:
                    continue
                try:
                    card = str(int(float(c2)))
                except Exception:
                    card = c2
                name_val = r[2].strip() if len(r) > 2 else ''
                sec = normalize_sec(r[4].strip() if len(r) > 4 else '')
                post = r[5].strip() if len(r) > 5 else ''
                try:
                    ot_hr = float(r[37]) if len(r) > 37 and r[37] else 0.0
                    p_days = int(float(r[38])) if len(r) > 38 and r[38] else 0
                    a_days = int(float(r[39])) if len(r) > 39 and r[39] else 0
                    l_days = int(float(r[40])) if len(r) > 40 and r[40] else 0
                    wh_days = int(float(r[41])) if len(r) > 41 and r[41] else 5
                    mont = int(float(r[43])) if len(r) > 43 and r[43] else days_in_month
                except Exception:
                    continue
                emp_matrix.append({
                    'card_no': card,
                    'name_file': name_val,
                    'section': sec,
                    'post': post,
                    'ot_hours': ot_hr,
                    'present': p_days,
                    'absent': a_days,
                    'leave': l_days,
                    'holiday': wh_days,
                    'days_in_month': mont
                })
        else:
            # Raw punch format
            emp_stats = {}
            for r in reader:
                if not r or len(r) < 11:
                    continue
                card_no = r[0].strip()
                name_in_file = r[1].strip() if len(r) > 1 else ''
                shift = r[3].strip() if len(r) > 3 else ''
                c4 = r[4].strip() if len(r) > 4 else '0:00'
                c10 = r[10].strip() if len(r) > 10 else '0:00'
                c11 = r[11].strip() if len(r) > 11 else '0:00'

                if not card_no or not card_no.replace(' ', '').isalnum():
                    continue

                if card_no not in emp_stats:
                    emp_stats[card_no] = {
                        'card_no': card_no,
                        'name_file': name_in_file,
                        'present': 0,
                        'absent': 0,
                        'holiday': 0,
                        'ot_hours': 0.0,
                    }

                st = emp_stats[card_no]
                if c10 and c10 != '0:00' and ':' in c10:
                    try:
                        parts = c10.split(':')
                        st['ot_hours'] += int(parts[0]) + int(parts[1]) / 60.0
                    except Exception:
                        pass

                if shift == 'Day Off / Holiday' or 'Holiday' in shift:
                    st['holiday'] += 1
                elif c11 in ('9:00', '22:59') or (c4 == '0:00' and c11 != '0:00'):
                    st['absent'] += 1
                elif c4 != '0:00':
                    st['present'] += 1
                else:
                    st['absent'] += 1

            for card_no, st in emp_stats.items():
                db_emp = db_emps.get(card_no, {})
                ld = get_employee_leave_dates(db_emp.get('leave_records'), db_emp.get('leave_cl', 0), db_emp.get('leave_sl', 0), db_emp.get('leave_el', 0), db_emp.get('leave_start'))
                l_days = sum(1 for d in ld.keys() if d.year == year and d.month == month)
                a_days = max(0, st['absent'] - l_days)
                h_days = st['holiday'] if st['holiday'] > 0 else 4
                p_days = max(0, days_in_month - h_days - a_days - l_days)
                emp_matrix.append({
                    'card_no': card_no,
                    'name_file': st['name_file'],
                    'section': db_emp.get('section', 'Production'),
                    'post': db_emp.get('designation', 'Worker'),
                    'ot_hours': st['ot_hours'],
                    'present': p_days,
                    'absent': a_days,
                    'leave': l_days,
                    'holiday': h_days,
                    'days_in_month': days_in_month
                })

    if not emp_matrix:
        conn.close()
        return jsonify({'success': False, 'error': 'ফাইলে কোনো উপযুক্ত অ্যাটেন্ডেন্স ডাটা পাওয়া যায়নি'}), 400

    # Delete existing payroll records for this month
    cursor.execute("DELETE FROM payroll_records WHERE month_str = ?", (month_str,))

    payroll_list = []
    for item in emp_matrix:
        card_no = item['card_no']
        db_emp = db_emps.get(card_no, {})
        name = db_emp.get('name_en') or item.get('name_file') or f"Worker {card_no}"
        designation = db_emp.get('designation') or item.get('post') or 'Worker'
        section = db_emp.get('section') or item.get('section') or 'Production'
        grade = str(db_emp.get('grade') or '4')
        gross = float(db_emp.get('gross', 12500.0))

        medical = 750.0
        ta = 450.0
        fa = 1250.0
        if gross <= 9875.0 or 'trainee' in str(grade).lower() or 'ট্রেনি' in str(grade):
            basic = 4950.0
            house_rent = 2475.0
        else:
            basic = round((gross - 2450.0) / 1.5, 2)
            house_rent = round(basic * 0.5, 2)

        p_days = item['present']
        a_days = item['absent']
        l_days = item['leave']
        h_days = item['holiday']
        payable_days = p_days + h_days + l_days
        m_days = item.get('days_in_month', days_in_month) or 31

        # Absent deduction: only unexcused absent days are deducted
        absent_deduction = round((basic / float(m_days)) * a_days, 2)

        # Overtime check
        if is_exempt_from_ot(section, designation, card_no):
            ot_hours = 0.0
            ot_rate = 0.0
            ot_amount = 0.0
        else:
            ot_hours = round(float(item.get('ot_hours', 0.0)), 2)
            ot_rate = round(basic / 104.0, 2)
            ot_amount = round(ot_hours * ot_rate, 2)

        net_salary = round(gross - absent_deduction, 2)
        total_payable = round(net_salary + ot_amount, 2)

        cursor.execute('''
            INSERT INTO payroll_records (
                month_str, emp_id, name, designation, section, grade, basic, house_rent,
                medical, ta, fa, gross, present_days, absent_days, holiday_days, leave_days,
                payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            month_str, card_no, name, designation, section, grade, basic, house_rent,
            medical, ta, fa, gross, p_days, a_days, h_days, l_days,
            payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary
        ))
        new_id = cursor.lastrowid

        row_record = {
            'id': new_id,
            'month_str': month_str,
            'emp_id': card_no,
            'name': name,
            'designation': designation,
            'section': section,
            'grade': grade,
            'basic': basic,
            'house_rent': house_rent,
            'medical': medical,
            'ta': ta,
            'fa': fa,
            'gross': gross,
            'present_days': p_days,
            'absent_days': a_days,
            'holiday_days': h_days,
            'leave_days': l_days,
            'payable_days': payable_days,
            'absent_deduction': absent_deduction,
            'ot_hours': ot_hours,
            'ot_rate': ot_rate,
            'ot_amount': ot_amount,
            'net_salary': net_salary,
            'total_payable': total_payable
        }
        payroll_list.append(row_record)

    conn.commit()
    conn.close()

    return jsonify({
        'success': True,
        'message': f'{month_str} মাসের মোট {len(payroll_list)} জন কর্মীর স্যালারি ও হাজিরা সফলভাবে প্রসেস করা হয়েছে!',
        'count': len(payroll_list),
        'records': payroll_list
    })


@app.route('/api/payroll', methods=['GET'])
def get_payroll():
    month_str = request.args.get('month', '').strip()
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute('SELECT DISTINCT month_str FROM payroll_records ORDER BY id DESC')
    avail_months = [r[0] for r in cursor.fetchall() if r[0]]

    if month_str and month_str != 'all':
        cursor.execute('''
            SELECT id, month_str, emp_id, name, designation, section, grade, basic, house_rent,
                   medical, ta, fa, gross, present_days, absent_days, holiday_days, leave_days,
                   payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary
            FROM payroll_records WHERE month_str = ? ORDER BY CAST(emp_id AS INTEGER) ASC
        ''', (month_str,))
    else:
        # If no month specified, take the first available month if any
        if avail_months:
            target_month = avail_months[0]
            cursor.execute('''
                SELECT id, month_str, emp_id, name, designation, section, grade, basic, house_rent,
                       medical, ta, fa, gross, present_days, absent_days, holiday_days, leave_days,
                       payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary
                FROM payroll_records WHERE month_str = ? ORDER BY CAST(emp_id AS INTEGER) ASC
            ''', (target_month,))
        else:
            cursor.execute('''
                SELECT id, month_str, emp_id, name, designation, section, grade, basic, house_rent,
                       medical, ta, fa, gross, present_days, absent_days, holiday_days, leave_days,
                       payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary
                FROM payroll_records ORDER BY CAST(emp_id AS INTEGER) ASC
            ''')
    cols = ['id', 'month_str', 'emp_id', 'name', 'designation', 'section', 'grade', 'basic', 'house_rent',
            'medical', 'ta', 'fa', 'gross', 'present_days', 'absent_days', 'holiday_days', 'leave_days',
            'payable_days', 'absent_deduction', 'ot_hours', 'ot_rate', 'ot_amount', 'net_salary']
    payroll_rows = cursor.fetchall()

    cursor.execute('SELECT emp_id_en, joining_date_en, joining_date_bn FROM employees')
    join_map = {}
    for erow in cursor.fetchall():
        cid = str(erow[0] or '').strip()
        if cid:
            join_map[cid] = (erow[1] or erow[2] or '').strip()

    records = []
    for row in payroll_rows:
        d = dict(zip(cols, row))
        net = float(d.get('net_salary') or 0)
        ot_amt = float(d.get('ot_amount') or 0)
        d['total_payable'] = round(net + ot_amt, 2)
        d['joining_date'] = join_map.get(str(d.get('emp_id') or '').strip(), '')
        records.append(d)

    conn.close()
    return jsonify({'success': True, 'records': records, 'available_months': avail_months})

@app.route('/api/payroll/export-excel', methods=['POST'])
def export_payroll_excel():
    import openpyxl
    from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
    from openpyxl.utils import get_column_letter

    data = request.json or {}
    records = data.get('records', [])
    sheet_type = (data.get('sheet_type') or 'salary').strip().lower()
    month_title = (data.get('month_title') or 'SALARY SHEET').strip()
    factory_name_en = (data.get('factory_name_en') or 'FAIR POLY LTD.').strip()
    factory_name_bn = (data.get('factory_name_bn') or 'ফেয়ার পলি লিঃ').strip()
    factory_address = (data.get('factory_address') or 'কান্দি বোলিয়ারপুর, হরিণধরা, হেমায়েতপুর, সাভার, ঢাকা।').strip()

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Final Summary' if sheet_type == 'summary' else ('OT Sheet' if sheet_type == 'ot' else 'Salary Sheet')

    # Page setup: A4 Landscape, Fit to 1 page wide
    ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0

    thin = Side(border_style='thin', color='475569')
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    header_fill = PatternFill(start_color='F1F5F9', end_color='F1F5F9', fill_type='solid')
    total_fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
    payable_fill = PatternFill(start_color='DCFCE7', end_color='DCFCE7', fill_type='solid')
    ot_fill = PatternFill(start_color='FEF3C7', end_color='FEF3C7', fill_type='solid')

    if sheet_type == 'summary':
        order = ['Head Office', 'Factory staff', 'Poly', 'Cartoon', 'Crochet', 'Jacquard']
        sec_groups = {}
        for rec in records:
            sec = re.sub(r'[\r\n]+', ' ', str(rec.get('section') or 'Other')).strip()
            if sec not in sec_groups:
                sec_groups[sec] = {
                    'section': sec, 'pop': 0, 'basic': 0.0, 'house': 0.0,
                    'ma': 0.0, 'fa': 0.0, 'ta': 0.0, 'gross': 0.0,
                    'ded': 0.0, 'net': 0.0, 'ot_hrs': 0.0, 'ot_tk': 0.0
                }
            g = sec_groups[sec]
            g['pop'] += 1
            g['basic'] += float(rec.get('basic') or 0)
            g['house'] += float(rec.get('house_rent') or 0)
            g['ma'] += float(rec.get('medical') or 0)
            g['fa'] += float(rec.get('fa') or 0)
            g['ta'] += float(rec.get('ta') or 0)
            g['gross'] += float(rec.get('gross') or 0)
            g['ded'] += float(rec.get('absent_deduction') or 0)
            g['net'] += float(rec.get('net_salary') or 0)
            g['ot_hrs'] += float(rec.get('ot_hours') or 0)
            g['ot_tk'] += float(rec.get('ot_amount') or 0)

        def sec_sort_key(s):
            s_low = s.lower()
            for idx, o in enumerate(order):
                if o.lower() == s_low:
                    return (0, idx, s)
            return (1, 0, s)

        sorted_secs = sorted(sec_groups.keys(), key=sec_sort_key)

        ws['A1'] = factory_name_en
        ws['A1'].font = Font(name='Arial', size=13, bold=True)
        ws['A2'] = factory_address
        ws['A2'].font = Font(name='Arial', size=10)
        ws['A3'] = 'Salary Sheet'
        ws['A3'].font = Font(name='Arial', size=11, bold=True)
        ws['A4'] = f'For the month of {month_title}'
        ws['A4'].font = Font(name='Arial', size=11, bold=True)

        sal_headers = ['Section', 'Population', 'Basic', 'House Rent', 'M A', 'F A', 'T A', 'Gross Salary', 'deduction', 'Advance', 'Net salary', 'Remarks']
        r_h1 = 6
        for c_idx, h in enumerate(sal_headers, start=1):
            c = ws.cell(row=r_h1, column=c_idx, value=h)
            c.font = Font(name='Arial', size=10, bold=True)
            c.alignment = Alignment(horizontal='center', vertical='center')
            c.fill = header_fill
            c.border = border
        ws.row_dimensions[r_h1].height = 22

        cur_r = 7
        t_pop = t_basic = t_house = t_ma = t_fa = t_ta = t_gross = t_ded = t_net = 0
        for s_key in sorted_secs:
            g = sec_groups[s_key]
            b = round(g['basic'])
            h_r = round(g['house'])
            ma = round(g['ma'])
            fa = round(g['fa'])
            ta = round(g['ta'])
            gr = round(g['gross'])
            dd = round(g['ded'])
            nt = round(g['net'])

            t_pop += g['pop']
            t_basic += b
            t_house += h_r
            t_ma += ma
            t_fa += fa
            t_ta += ta
            t_gross += gr
            t_ded += dd
            t_net += nt

            vals = [g['section'].upper(), g['pop'], b, h_r, ma, fa, ta, gr, dd if dd > 0 else '-', '-', nt, '']
            for c_idx, v in enumerate(vals, start=1):
                c = ws.cell(row=cur_r, column=c_idx, value=v)
                c.font = Font(name='Arial', size=10, bold=(c_idx in (1, 11)))
                c.border = border
                c.alignment = Alignment(horizontal='left' if c_idx == 1 else 'right', vertical='center')
                if isinstance(v, int) and c_idx >= 3:
                    c.number_format = '#,##0'
            ws.row_dimensions[cur_r].height = 20
            cur_r += 1

        # Table 1 Total
        sal_tots = ['TOTAL', t_pop, t_basic, t_house, t_ma, t_fa, t_ta, t_gross, t_ded if t_ded > 0 else '-', '-', t_net, '']
        for c_idx, v in enumerate(sal_tots, start=1):
            c = ws.cell(row=cur_r, column=c_idx, value=v)
            c.font = Font(name='Arial', size=10, bold=True)
            c.fill = total_fill
            c.border = border
            c.alignment = Alignment(horizontal='left' if c_idx == 1 else 'right', vertical='center')
            if isinstance(v, int) and c_idx >= 3:
                c.number_format = '#,##0'
        ws.row_dimensions[cur_r].height = 22
        cur_r += 2

        # Table 2 Header
        ws.cell(row=cur_r, column=1, value='Over Time').font = Font(name='Arial', size=11, bold=True)
        cur_r += 1
        ws.cell(row=cur_r, column=1, value=f'For the month of {month_title}').font = Font(name='Arial', size=11, bold=True)
        cur_r += 2

        ot_headers = ['Section', 'Population', 'Basic', 'House Rent', 'M A', 'F A', 'T A', 'Over time', '', '', 'Total Over Time', 'Remarks']
        for c_idx, h in enumerate(ot_headers, start=1):
            c = ws.cell(row=cur_r, column=c_idx, value=h)
            c.font = Font(name='Arial', size=10, bold=True)
            c.alignment = Alignment(horizontal='center', vertical='center')
            c.fill = header_fill
            c.border = border
        ws.row_dimensions[cur_r].height = 22
        cur_r += 1

        ot_allowed = {'cartoon', 'catoon', 'poly', 'crochet', 'jacquard'}
        ot_pop = ot_basic = ot_house = ot_ma = ot_fa = ot_ta = ot_hrs = ot_tk = 0
        for s_key in sorted_secs:
            if s_key.lower().strip() not in ot_allowed:
                continue
            g = sec_groups[s_key]
            b = round(g['basic'])
            h_r = round(g['house'])
            ma = round(g['ma'])
            fa = round(g['fa'])
            ta = round(g['ta'])
            oh = round(g['ot_hrs'], 1)
            otk = round(g['ot_tk'])

            ot_pop += g['pop']
            ot_basic += b
            ot_house += h_r
            ot_ma += ma
            ot_fa += fa
            ot_ta += ta
            ot_hrs += oh
            ot_tk += otk

            vals = [g['section'].upper(), g['pop'], b, h_r, ma, fa, ta, oh if oh > 0 else '-', '', '', otk if otk > 0 else '-', '']
            for c_idx, v in enumerate(vals, start=1):
                c = ws.cell(row=cur_r, column=c_idx, value=v)
                c.font = Font(name='Arial', size=10, bold=(c_idx in (1, 11)))
                c.border = border
                c.alignment = Alignment(horizontal='left' if c_idx == 1 else 'right', vertical='center')
                if isinstance(v, int) and c_idx >= 3:
                    c.number_format = '#,##0'
            ws.row_dimensions[cur_r].height = 20
            cur_r += 1

        ot_tots = ['TOTAL', ot_pop, ot_basic, ot_house, ot_ma, ot_fa, ot_ta, round(ot_hrs, 1), '-', '', ot_tk, '']
        for c_idx, v in enumerate(ot_tots, start=1):
            c = ws.cell(row=cur_r, column=c_idx, value=v)
            c.font = Font(name='Arial', size=10, bold=True)
            c.fill = total_fill
            c.border = border
            c.alignment = Alignment(horizontal='left' if c_idx == 1 else 'right', vertical='center')
            if isinstance(v, int) and c_idx >= 3:
                c.number_format = '#,##0'
        ws.row_dimensions[cur_r].height = 22
        cur_r += 1

        grand_total = t_net + ot_tk
        c_lbl = ws.cell(row=cur_r, column=8, value='Total')
        c_lbl.font = Font(name='Arial', size=11, bold=True)
        c_lbl.alignment = Alignment(horizontal='center', vertical='center')
        c_lbl.border = border
        c_val = ws.cell(row=cur_r, column=11, value=grand_total)
        c_val.font = Font(name='Arial', size=11, bold=True)
        c_val.fill = payable_fill
        c_val.border = border
        c_val.number_format = '#,##0'
        ws.row_dimensions[cur_r].height = 24

        widths = {1: 16, 2: 11, 3: 12, 4: 12, 5: 10, 6: 10, 7: 10, 8: 13, 9: 11, 10: 10, 11: 15, 12: 14}
        for c_idx, w in widths.items():
            ws.column_dimensions[get_column_letter(c_idx)].width = w

        out = io.BytesIO()
        wb.save(out)
        out.seek(0)
        safe_month = re.sub(r'[^A-Za-z0-9_-]+', '_', month_title)
        return send_file(
            out,
            as_attachment=True,
            download_name=f'Final_Summary_Sheet_{safe_month}.xlsx',
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )

    if sheet_type == 'ot':
        total_cols = 17
        last_col_letter = get_column_letter(total_cols)

        ws.merge_cells(f'A1:{last_col_letter}1')
        ws['A1'] = factory_name_en.upper()
        ws['A1'].font = Font(name='Arial', size=14, bold=True)
        ws['A1'].alignment = Alignment(horizontal='center', vertical='center')

        ws.merge_cells(f'A2:{last_col_letter}2')
        ws['A2'] = factory_name_bn
        ws['A2'].font = Font(name='Arial', size=12, bold=True)
        ws['A2'].alignment = Alignment(horizontal='center', vertical='center')

        ws.merge_cells(f'A3:{last_col_letter}3')
        ws['A3'] = factory_address
        ws['A3'].font = Font(name='Arial', size=10)
        ws['A3'].alignment = Alignment(horizontal='center', vertical='center')

        ws.merge_cells(f'A4:{last_col_letter}4')
        ws['A4'] = f'OVER TIME (OT) SHEET FOR THE MONTH OF {month_title.upper()}'
        ws['A4'].font = Font(name='Arial', size=11, bold=True, underline='single')
        ws['A4'].alignment = Alignment(horizontal='center', vertical='center')

        headers = [
            'SL No', 'Card No', 'Name Employee', 'Date of Join', 'Section',
            'Designation', 'Grade', 'Basic', 'House Rent', 'M A',
            'T A', 'F A', 'Gross Salary', 'Over Time', 'OT Rate', 'OT TAKA', 'Sign'
        ]
        r_h = 6
        for c_idx, h_text in enumerate(headers, start=1):
            c = ws.cell(row=r_h, column=c_idx, value=h_text)
            c.font = Font(name='Arial', size=9, bold=True)
            c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            c.fill = ot_fill if c_idx == 16 else header_fill
            c.border = border
        ws.row_dimensions[r_h].height = 24

        tot_basic = tot_house = tot_gross = tot_ot_hrs = tot_ot_tk = 0.0
        cur_row = 7
        for idx, rec in enumerate(records, start=1):
            basic = float(rec.get('basic') or 0)
            house = float(rec.get('house_rent') or 0)
            med = float(rec.get('medical') or 0)
            ta = float(rec.get('ta') or 0)
            fa = float(rec.get('fa') or 0)
            gross = float(rec.get('gross') or 0)
            ot_h = float(rec.get('ot_hours') or 0)
            ot_rate = float(rec.get('ot_rate') or 0)
            ot_tk = float(rec.get('ot_amount') or 0)

            tot_basic += basic
            tot_house += house
            tot_gross += gross
            tot_ot_hrs += ot_h
            tot_ot_tk += ot_tk

            vals = [
                idx, str(rec.get('emp_id', '')), str(rec.get('name', '')),
                str(rec.get('joining_date', '')), str(rec.get('section', '')),
                str(rec.get('designation', '')), str(rec.get('grade', '')),
                round(basic), round(house), round(med), round(ta), round(fa), round(gross),
                ot_h, round(ot_rate, 2), round(ot_tk), ''
            ]
            for c_idx, val in enumerate(vals, start=1):
                cell = ws.cell(row=cur_row, column=c_idx, value=val)
                cell.font = Font(name='Arial', size=9, bold=(c_idx in (13, 14, 16)))
                cell.border = border
                cell.alignment = Alignment(horizontal='left' if c_idx == 3 else 'center', vertical='center')
                if c_idx == 16:
                    cell.fill = ot_fill
            ws.row_dimensions[cur_row].height = 20
            cur_row += 1

        ws.merge_cells(f'A{cur_row}:G{cur_row}')
        ws[f'A{cur_row}'] = 'GRAND TOTAL:'
        ws[f'A{cur_row}'].alignment = Alignment(horizontal='right', vertical='center')
        ot_totals = {
            8: round(tot_basic), 9: round(tot_house), 13: round(tot_gross),
            14: round(tot_ot_hrs, 1), 16: round(tot_ot_tk)
        }
        for c_idx in range(1, total_cols + 1):
            cell = ws.cell(row=cur_row, column=c_idx)
            if c_idx in ot_totals:
                cell.value = ot_totals[c_idx]
            cell.font = Font(name='Arial', size=9, bold=True)
            cell.fill = total_fill
            cell.border = border
            if c_idx > 7:
                cell.alignment = Alignment(horizontal='center', vertical='center')
        ws.row_dimensions[cur_row].height = 22

        widths = {
            1: 6, 2: 9, 3: 24, 4: 12, 5: 13, 6: 18, 7: 7,
            8: 9, 9: 10, 10: 7, 11: 7, 12: 7, 13: 11,
            14: 10, 15: 9, 16: 11, 17: 16
        }
        for c_idx, w in widths.items():
            ws.column_dimensions[get_column_letter(c_idx)].width = w

        out = io.BytesIO()
        wb.save(out)
        out.seek(0)
        safe_month = re.sub(r'[^A-Za-z0-9_-]+', '_', month_title)
        return send_file(
            out,
            as_attachment=True,
            download_name=f'OT_Sheet_{safe_month}.xlsx',
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )

    # SALARY SHEET EXPORT (20 columns: NO OT columns, NO Action column)
    total_cols = 20
    last_col_letter = get_column_letter(total_cols)

    ws.merge_cells(f'A1:{last_col_letter}1')
    ws['A1'] = factory_name_en.upper()
    ws['A1'].font = Font(name='Arial', size=14, bold=True)
    ws['A1'].alignment = Alignment(horizontal='center', vertical='center')

    ws.merge_cells(f'A2:{last_col_letter}2')
    ws['A2'] = factory_name_bn
    ws['A2'].font = Font(name='Arial', size=12, bold=True)
    ws['A2'].alignment = Alignment(horizontal='center', vertical='center')

    ws.merge_cells(f'A3:{last_col_letter}3')
    ws['A3'] = factory_address
    ws['A3'].font = Font(name='Arial', size=10)
    ws['A3'].alignment = Alignment(horizontal='center', vertical='center')

    ws.merge_cells(f'A4:{last_col_letter}4')
    ws['A4'] = f'MONTHLY SALARY / WAGES SHEET FOR THE MONTH OF {month_title.upper()}'
    ws['A4'].font = Font(name='Arial', size=11, bold=True, underline='single')
    ws['A4'].alignment = Alignment(horizontal='center', vertical='center')

    # Header rows (rows 6 and 7)
    r_h1 = 6
    r_h2 = 7
    single_headers = [
        (1, 'SL'), (2, 'Card No'), (3, 'Name of Employee'), (4, 'Designation'),
        (5, 'Section'), (6, 'Grd'), (7, 'Basic'), (8, 'H/Rent'),
        (9, 'Med'), (10, 'Food'), (11, 'Conv'), (12, 'Gross'),
        (18, 'Abs. Ded'), (19, 'Net Salary'), (20, 'Signature / Thumb')
    ]
    for col_idx, title in single_headers:
        col_let = get_column_letter(col_idx)
        ws.merge_cells(f'{col_let}{r_h1}:{col_let}{r_h2}')
        cell = ws.cell(row=r_h1, column=col_idx, value=title)
        cell.font = Font(name='Arial', size=9, bold=True)
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        cell.fill = payable_fill if col_idx == 19 else header_fill

    ws.merge_cells(f'M{r_h1}:Q{r_h1}')
    ws[f'M{r_h1}'] = 'Attendance Days'
    ws[f'M{r_h1}'].font = Font(name='Arial', size=9, bold=True)
    ws[f'M{r_h1}'].alignment = Alignment(horizontal='center', vertical='center')
    ws[f'M{r_h1}'].fill = header_fill

    for idx, sub in enumerate(['P', 'A', 'L', 'H', 'Pay'], start=13):
        c = ws.cell(row=r_h2, column=idx, value=sub)
        c.font = Font(name='Arial', size=8, bold=True)
        c.alignment = Alignment(horizontal='center', vertical='center')
        c.fill = header_fill

    for r in (r_h1, r_h2):
        for c_idx in range(1, total_cols + 1):
            ws.cell(row=r, column=c_idx).border = border

    tot_basic = tot_house = tot_gross = tot_ded = tot_net = 0.0
    cur_row = 8
    for idx, rec in enumerate(records, start=1):
        basic = float(rec.get('basic') or 0)
        house = float(rec.get('house_rent') or 0)
        med = float(rec.get('medical') or 0)
        fa = float(rec.get('fa') or 0)
        ta = float(rec.get('ta') or 0)
        gross = float(rec.get('gross') or 0)
        p_days = int(rec.get('present_days') or 0)
        a_days = int(rec.get('absent_days') or 0)
        l_days = int(rec.get('leave_days') or 0)
        h_days = int(rec.get('holiday_days') or 0)
        pay_days = int(rec.get('payable_days') or 0)
        ded = float(rec.get('absent_deduction') or 0)
        net = float(rec.get('net_salary') or 0)

        tot_basic += basic
        tot_house += house
        tot_gross += gross
        tot_ded += ded
        tot_net += net

        vals = [
            idx, str(rec.get('emp_id', '')), str(rec.get('name', '')),
            str(rec.get('designation', '')), str(rec.get('section', '')), str(rec.get('grade', '')),
            round(basic), round(house), round(med), round(fa), round(ta), round(gross),
            p_days, a_days, l_days, h_days, pay_days,
            round(ded), round(net), ''
        ]
        for c_idx, val in enumerate(vals, start=1):
            cell = ws.cell(row=cur_row, column=c_idx, value=val)
            cell.font = Font(name='Arial', size=9, bold=(c_idx in (12, 19)))
            cell.border = border
            cell.alignment = Alignment(horizontal='left' if c_idx == 3 else 'center', vertical='center')
            if c_idx == 19:
                cell.fill = payable_fill
        ws.row_dimensions[cur_row].height = 20
        cur_row += 1

    # Grand total row
    ws.merge_cells(f'A{cur_row}:F{cur_row}')
    ws[f'A{cur_row}'] = 'GRAND TOTAL:'
    ws[f'A{cur_row}'].alignment = Alignment(horizontal='right', vertical='center')
    totals_map = {
        7: round(tot_basic), 8: round(tot_house), 12: round(tot_gross),
        18: round(tot_ded), 19: round(tot_net)
    }
    for c_idx in range(1, total_cols + 1):
        cell = ws.cell(row=cur_row, column=c_idx)
        if c_idx in totals_map:
            cell.value = totals_map[c_idx]
        cell.font = Font(name='Arial', size=9, bold=True)
        cell.fill = total_fill
        cell.border = border
        if c_idx > 6:
            cell.alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[cur_row].height = 22

    widths = {
        1: 5, 2: 9, 3: 24, 4: 18, 5: 13, 6: 7,
        7: 9, 8: 9, 9: 6, 10: 6, 11: 6, 12: 10,
        13: 5, 14: 5, 15: 5, 16: 5, 17: 6,
        18: 9, 19: 12, 20: 18
    }
    for c_idx, w in widths.items():
        ws.column_dimensions[get_column_letter(c_idx)].width = w

    out = io.BytesIO()
    wb.save(out)
    out.seek(0)
    safe_month = re.sub(r'[^A-Za-z0-9_-]+', '_', month_title)
    return send_file(
        out,
        as_attachment=True,
        download_name=f'Salary_Sheet_{safe_month}.xlsx',
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )

@app.route('/api/payroll/<int:record_id>', methods=['PUT'])
def update_payroll_entry(record_id):
    data = request.json or {}
    conn = get_db()
    cursor = conn.cursor()

    gross = float(data.get('gross', 12500))
    basic = round((gross - 2450.0) / 1.5, 2)
    house_rent = round(basic * 0.5, 2)
    p_days = int(data.get('present_days', 0))
    a_days = int(data.get('absent_days', 0))
    h_days = int(data.get('holiday_days', 4))
    l_days = int(data.get('leave_days', 0))
    payable_days = p_days + h_days + l_days

    days_in_month = int(data.get('days_in_month', 30))
    absent_deduction = round((basic / max(days_in_month, 28)) * a_days, 2)

    ot_hours = float(data.get('ot_hours', 0))
    ot_rate = round(basic / 104.0, 2)
    ot_amount = round(ot_hours * ot_rate, 2)

    net_salary = round(gross - absent_deduction, 2)
    total_payable = round(net_salary + ot_amount, 2)

    cursor.execute('''
        UPDATE payroll_records SET
            name = ?, designation = ?, section = ?, grade = ?,
            gross = ?, basic = ?, house_rent = ?,
            present_days = ?, absent_days = ?, holiday_days = ?, leave_days = ?, payable_days = ?,
            absent_deduction = ?, ot_hours = ?, ot_rate = ?, ot_amount = ?, net_salary = ?
        WHERE id = ?
    ''', (
        re.sub(r'\s+', ' ', str(data.get('name', '')).strip()),
        re.sub(r'\s+', ' ', str(data.get('designation', '')).strip()),
        re.sub(r'\s+', ' ', str(data.get('section', '')).strip()),
        str(data.get('grade', '4')),
        gross, basic, house_rent,
        p_days, a_days, h_days, l_days, payable_days,
        absent_deduction, ot_hours, ot_rate, ot_amount, net_salary,
        record_id
    ))
    conn.commit()
    conn.close()
    return jsonify({
        'success': True,
        'message': 'স্যালারি রেকর্ড সফলভাবে আপডেট করা হয়েছে।',
        'record': {
            'id': record_id,
            'name': data.get('name', ''),
            'designation': data.get('designation', ''),
            'section': data.get('section', ''),
            'grade': str(data.get('grade', '4')),
            'gross': gross,
            'basic': basic,
            'house_rent': house_rent,
            'present_days': p_days,
            'absent_days': a_days,
            'holiday_days': h_days,
            'leave_days': l_days,
            'payable_days': payable_days,
            'absent_deduction': absent_deduction,
            'ot_hours': ot_hours,
            'ot_rate': ot_rate,
            'ot_amount': ot_amount,
            'net_salary': net_salary,
            'total_payable': total_payable
        }
    })

# ---------------------------------------------------------------------
# DAILY ATTENDANCE & ZKTECO LAN SYNC APIS (WITH PERMANENT DB STORAGE)
# ---------------------------------------------------------------------

ZK_DB_PATH = r"C:\Program Files (x86)\ZKTime.Net\ZKTimeNet.db"
ZK_DEVICE_IP = "192.168.0.199"
ZK_DEVICE_PORT = 4370

# In-memory cache & lock for live device attendance + background auto-sync
zk_sync_lock = threading.Lock()
device_att_cache = {
    'last_sync': 0,
    'last_success_time': None,
    'last_auto_check': None,
    'auto_sync_enabled': True,
    'auto_sync_interval_sec': 120,  # checks every 2 mins; full sync every 5 mins when online
    'punches_by_date': {},  # date_str -> {pin: [punch_time_str]}
    'all_dates': [],
    'latest_punch': None,
    'total_device_punches': 0,
    'device_name': '',
    'device_users': 0,
    'last_new_saved': 0,
    'is_online': False,
    'lan_ping_ok': False,
    'last_error': ''
}

def _tcp_port_probe(ip, port, timeout=1.5):
    """Fast 1.5s TCP port check so offline devices fail immediately instead of blocking 50s."""
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(timeout)
    try:
        return s.connect_ex((ip, int(port))) == 0
    except Exception:
        return False
    finally:
        try:
            s.close()
        except Exception:
            pass

def _icmp_ping_probe(ip):
    """Fast 1-packet ICMP ping check (handles Windows exit=0 on 'Destination host unreachable')."""
    import subprocess
    try:
        flag = '-n' if os.name == 'nt' else '-c'
        w_flag = ['-w', '1000'] if os.name == 'nt' else ['-W', '1']
        kwargs = {'stdout': subprocess.PIPE, 'stderr': subprocess.DEVNULL, 'timeout': 2.5, 'text': True}
        if os.name == 'nt':
            kwargs['creationflags'] = getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)
        res = subprocess.run(['ping', flag, '1'] + w_flag + [ip], **kwargs)
        out = res.stdout or ''
        if os.name == 'nt':
            return (f'Reply from {ip}:' in out) and ('TTL=' in out.upper())
        return res.returncode == 0
    except Exception:
        return False

def _get_pending_transfer_ids():
    try:
        conn = get_db()
        rows = [str(r[0]).strip() for r in conn.execute("SELECT emp_id FROM pending_zk_transfers ORDER BY queued_at ASC").fetchall()]
        conn.close()
        return rows
    except Exception:
        return []

def _queue_pending_transfers(emp_ids):
    if not emp_ids:
        return
    try:
        conn = get_db()
        conn.executemany("INSERT OR IGNORE INTO pending_zk_transfers (emp_id) VALUES (?)", [(str(e).strip(),) for e in emp_ids if str(e).strip()])
        conn.commit()
        conn.close()
    except Exception:
        pass

def _clear_pending_transfers(emp_ids):
    if not emp_ids:
        return
    try:
        conn = get_db()
        conn.executemany("DELETE FROM pending_zk_transfers WHERE emp_id = ?", [(str(e).strip(),) for e in emp_ids if str(e).strip()])
        conn.commit()
        conn.close()
    except Exception:
        pass

class _SafeUDPSock:
    """Prevents Windows WinError 10040 when ZKTeco UDP packets exceed 1032 bytes."""
    def __init__(self, sock):
        self._s = sock
    def recv(self, n, *args):
        return self._s.recv(max(n, 65536), *args)
    def __getattr__(self, name):
        return getattr(self._s, name)

def _open_zk_connection(device_ip, device_port, timeout=8, force_udp=False):
    from zk import ZK
    zk = ZK(device_ip, port=device_port, timeout=timeout, password=0, force_udp=force_udp, ommit_ping=True)
    if force_udp and hasattr(zk, '_ZK__sock'):
        zk._ZK__sock = _SafeUDPSock(zk._ZK__sock)
    return zk.connect()

def _connect_zk_fast(device_ip, device_port, transfer_timeout=20):
    """
    Fast-fail connection helper (<3.5s when offline instead of 50-80s!):
    1. Probes TCP port 4370 for 1.5s. If open -> connects via TCP immediately.
    2. If TCP closed/timed out -> tries a quick 2s UDP connect.
    3. If both fail -> checks ICMP ping to give an exact diagnosis (LAN cable vs port 4370).
    Returns: (conn, None) or (None, diagnostic_error_str)
    """
    tcp_open = _tcp_port_probe(device_ip, device_port, timeout=1.5)
    if tcp_open:
        try:
            conn = _open_zk_connection(device_ip, device_port, timeout=transfer_timeout, force_udp=False)
            device_att_cache['lan_ping_ok'] = True
            return conn, None
        except Exception as ex:
            tcp_err = str(ex)
    else:
        tcp_err = 'TCP 4370 unreachable'

    # Quick 2s UDP fallback (never blocks 25s!)
    try:
        conn = _open_zk_connection(device_ip, device_port, timeout=2.5, force_udp=True)
        # Increase timeout after handshake succeeds so large attendance transfer never times out
        try:
            conn._ZK__sock.settimeout(transfer_timeout)
        except Exception:
            pass
        device_att_cache['lan_ping_ok'] = True
        return conn, None
    except Exception:
        pass

    # Both failed: diagnose whether device responds to ICMP ping at all
    icmp_ok = _icmp_ping_probe(device_ip)
    device_att_cache['lan_ping_ok'] = icmp_ok
    if icmp_ok:
        return None, f'Ping পাওয়া যাচ্ছে কিন্তু পোর্ট {device_port} ব্যস্ত/হ্যাং ({tcp_err}) — মেশিন একবার রিস্টার্ট করুন'
    return None, f'LAN নেটওয়ার্কে {device_ip} পাওয়া যাচ্ছে না (কেবল/সুইচ বা মেশিন পাওয়ার চেক করুন)'

def _fast_read_attendance(conn):
    """
    O(N) attendance parser using memoryview + unpack_from (avoids pyzk's O(N^2) bytes slicing
    which stalls on 30,000+ records on F19/ID Ver 6.60 devices).
    Returns list of (pin_str, timestamp_str) pairs.
    """
    from struct import unpack, unpack_from
    from zk import const

    conn.read_sizes()
    if not conn.records:
        return []

    users = conn.get_users() or []
    user_by_uid = {u.uid: str(u.user_id).strip() for u in users}
    raw_data, size = conn.read_with_buffer(const.CMD_ATTLOG_RRQ)
    if size < 4:
        return []

    total_size = unpack("I", raw_data[:4])[0]
    record_size = total_size // conn.records if conn.records else 40
    decode_time = conn._ZK__decode_time
    mv = memoryview(raw_data)[4:]
    n = len(mv)
    pairs = []
    pos = 0

    if record_size == 8:
        while pos + 8 <= n:
            uid, status, ts_bytes, punch = unpack_from('HB4sB', mv, pos)
            pos += 8
            dt = decode_time(ts_bytes)
            pairs.append((user_by_uid.get(uid, str(uid)), dt.strftime('%Y-%m-%d %H:%M:%S')))
    elif record_size == 16:
        while pos + 16 <= n:
            user_id, ts_bytes, status, punch, reserved, workcode = unpack_from('<I4sBB2sI', mv, pos)
            pos += 16
            dt = decode_time(ts_bytes)
            pairs.append((str(user_id), dt.strftime('%Y-%m-%d %H:%M:%S')))
    else:
        while pos + 40 <= n:
            uid, user_id_b, status, ts_bytes, punch, space = unpack_from('<H24sB4sB8s', mv, pos)
            pos += 40
            uid_str = bytes(user_id_b).split(b'\x00', 1)[0].decode(errors='ignore').strip()
            dt = decode_time(ts_bytes)
            pairs.append((uid_str or user_by_uid.get(uid, str(uid)), dt.strftime('%Y-%m-%d %H:%M:%S')))

    return pairs

def ping_zk_device_fast():
    """Fast (<3s) device status check without downloading all 30k+ attendance records."""
    device_ip, device_port = get_zk_device_config()
    with zk_sync_lock:
        conn, err = _connect_zk_fast(device_ip, device_port, transfer_timeout=6)
        if not conn:
            device_att_cache['is_online'] = False
            device_att_cache['last_error'] = err
            return False, '', 0, 0, err
        try:
            dev_name = ''
            try:
                dev_name = conn.get_device_name() or ''
            except Exception:
                pass
            conn.read_sizes()
            device_att_cache['is_online'] = True
            device_att_cache['device_name'] = dev_name
            device_att_cache['device_users'] = int(conn.users or 0)
            device_att_cache['total_device_punches'] = int(conn.records or 0)
            device_att_cache['last_error'] = ''
            return True, dev_name, int(conn.users or 0), int(conn.records or 0), ''
        except Exception as ex:
            err_s = str(ex)
            device_att_cache['is_online'] = False
            device_att_cache['last_error'] = err_s
            return False, '', 0, 0, err_s
        finally:
            try:
                conn.disconnect()
            except Exception:
                pass

def get_zk_device_config():
    try:
        conn = get_db()
        cur = conn.cursor()
        row = cur.execute("SELECT zk_device_ip, zk_device_port FROM factory_settings WHERE id = 1").fetchone()
        conn.close()
        if row:
            ip = (row[0] or ZK_DEVICE_IP).strip()
            port = int(row[1]) if row[1] else ZK_DEVICE_PORT
            return ip, port
    except Exception:
        pass
    return ZK_DEVICE_IP, ZK_DEVICE_PORT

def save_punches_to_db(punch_pairs, source='device_lan', device_ip=''):
    """
    Persist (emp_pin, punch_time_str) pairs into personal_files.db -> biometric_punches.
    Uses INSERT OR IGNORE on UNIQUE(emp_pin, punch_time) so repeated syncs never duplicate rows.
    Returns: (new_inserted_count, total_stored_count, latest_punch_str)
    """
    conn = get_db()
    cur = conn.cursor()
    before_cnt = cur.execute("SELECT COUNT(*) FROM biometric_punches").fetchone()[0]
    rows_to_insert = []
    for pin, t_str in punch_pairs:
        pin_s = str(pin).strip()
        t_s = str(t_str).strip()
        if not pin_s or len(t_s) < 10:
            continue
        d_s = t_s[:10]
        rows_to_insert.append((pin_s, t_s, d_s, source, device_ip))
    if rows_to_insert:
        cur.executemany(
            "INSERT OR IGNORE INTO biometric_punches (emp_pin, punch_time, punch_date, source, device_ip) VALUES (?, ?, ?, ?, ?)",
            rows_to_insert
        )
        conn.commit()
    after_cnt, latest_p = cur.execute("SELECT COUNT(*), MAX(punch_time) FROM biometric_punches").fetchone()
    conn.close()
    return max(0, after_cnt - before_cnt), after_cnt, latest_p

def get_biometric_db_stats():
    try:
        conn = get_db()
        cur = conn.cursor()
        row = cur.execute("SELECT COUNT(*), MAX(punch_time), COUNT(DISTINCT punch_date) FROM biometric_punches").fetchone()
        conn.close()
        if row:
            return int(row[0] or 0), row[1], int(row[2] or 0)
    except Exception as e:
        print("Error reading biometric_punches stats:", e)
    return 0, None, 0

@app.route('/api/zk-settings', methods=['GET', 'POST'])
def api_zk_settings():
    if request.method == 'POST':
        data = request.json or {}
        ip = str(data.get('device_ip', ZK_DEVICE_IP)).strip() or ZK_DEVICE_IP
        try:
            port = int(data.get('device_port', ZK_DEVICE_PORT))
        except Exception:
            port = ZK_DEVICE_PORT
        conn = get_db()
        cur = conn.cursor()
        cur.execute("UPDATE factory_settings SET zk_device_ip = ?, zk_device_port = ? WHERE id = 1", (ip, port))
        conn.commit()
        conn.close()
        # Reset cache so next sync uses new IP/port immediately
        device_att_cache['last_sync'] = 0
        return jsonify({'success': True, 'device_ip': ip, 'device_port': port, 'message': f'মেশিন সেটিংস ({ip}:{port}) সংরক্ষিত হয়েছে।'})
    ip, port = get_zk_device_config()
    total_saved, latest_p, total_days = get_biometric_db_stats()
    return jsonify({
        'success': True,
        'device_ip': ip,
        'device_port': port,
        'total_saved_punches': total_saved,
        'total_saved_days': total_days,
        'latest_punch': latest_p
    })

def _parse_rfid_card_int(raw_val):
    """Parse an RFID / Proximity card number string (e.g. '0012345678') into a 32-bit unsigned int for ZKTeco set_user(card=...)."""
    s = re.sub(r'[^0-9]', '', str(raw_val or '').strip())
    if not s:
        return 0, ''
    try:
        num = int(s)
        if num < 0 or num > 4294967295:
            return None, 'কার্ড নম্বর অবশ্যই সর্বোচ্চ ১০ ডিজিটের (0 – 4294967295) সংখ্যা হতে হবে।'
        return num, ''
    except Exception:
        return None, 'সঠিক সংখ্যাসূচক কার্ড নম্বর দিন।'


def _flush_pending_transfers_on_conn(zk_conn):
    """Push any queued pending_zk_transfers (ID + Name + RFID Card) while we already hold an open ZKTeco connection."""
    pending = _get_pending_transfer_ids()
    if not pending:
        return []
    conn_db = get_db()
    rows = conn_db.execute(
        f"SELECT emp_id_en, name_en, name_bn, rfid_card_no FROM employees WHERE emp_id_en IN ({','.join('?' for _ in pending)})",
        pending
    ).fetchall()
    conn_db.close()
    if not rows:
        _clear_pending_transfers(pending)
        return []

    existing_users = zk_conn.get_users() or []
    existing_by_pin = {str(u.user_id).strip(): u for u in existing_users}
    used_uids = {int(u.uid) for u in existing_users if u.uid is not None}
    next_uid = (max(used_uids) + 1) if used_uids else 1
    pushed = []

    for r in rows:
        pin = str(r[0] or '').strip()
        if not pin or not pin.isdigit():
            continue
        raw_name = str(r[1] or r[2] or f'EMP {pin}')
        ascii_name = re.sub(r'[^\x20-\x7E]', '', raw_name).strip()[:24] or f'EMP {pin}'
        db_card_int, _ = _parse_rfid_card_int(r[3])
        if db_card_int is None:
            db_card_int = 0
        try:
            if pin in existing_by_pin:
                u = existing_by_pin[pin]
                final_card = db_card_int if db_card_int > 0 else int(u.card or 0)
                zk_conn.set_user(
                    uid=int(u.uid), name=ascii_name, privilege=int(u.privilege or 0),
                    password=str(u.password or ''), group_id=str(u.group_id or ''),
                    user_id=pin, card=final_card
                )
            else:
                while next_uid in used_uids:
                    next_uid += 1
                zk_conn.set_user(uid=next_uid, name=ascii_name, privilege=0, password='', group_id='', user_id=pin, card=db_card_int)
                used_uids.add(next_uid)
                next_uid += 1
            pushed.append(pin)
        except Exception as ex:
            print(f"Auto-flush transfer failed for {pin}: {ex}")
    if pushed:
        _clear_pending_transfers(pushed)
    return pushed

def sync_punches_from_device(force=False):
    import time
    now = time.time()
    # Non-forced calls (page loads) never block on full 30k-record download; read from permanent DB instead.
    if not force:
        return device_att_cache.get('punches_by_date', {}), device_att_cache.get('all_dates', []), device_att_cache.get('is_online', False)

    device_ip, device_port = get_zk_device_config()
    last_err = ''
    punch_pairs = None
    auto_pushed = []

    with zk_sync_lock:
        conn, err = _connect_zk_fast(device_ip, device_port, transfer_timeout=25)
        if not conn:
            last_err = err
        else:
            try:
                try:
                    device_att_cache['device_name'] = conn.get_device_name() or ''
                except Exception:
                    pass
                # Also flush any queued new worker IDs automatically!
                try:
                    auto_pushed = _flush_pending_transfers_on_conn(conn)
                except Exception:
                    pass
                punch_pairs = _fast_read_attendance(conn)
                last_err = ''
            except Exception as ex:
                last_err = str(ex)
                punch_pairs = None
            finally:
                try:
                    conn.disconnect()
                except Exception:
                    pass

    if punch_pairs is not None:
        by_date = {}
        for pin, t_str in punch_pairs:
            d_str = t_str[:10]
            if d_str not in by_date:
                by_date[d_str] = {}
            if pin not in by_date[d_str]:
                by_date[d_str][pin] = []
            by_date[d_str][pin].append(t_str)

        new_saved, total_saved, latest_db_p = save_punches_to_db(punch_pairs, source='device_lan', device_ip=device_ip)
        all_dates = sorted(list(by_date.keys()), reverse=True)
        latest_p = latest_db_p or (punch_pairs[-1][1] if punch_pairs else None)

        device_att_cache['last_sync'] = now
        device_att_cache['last_success_time'] = datetime.now().strftime('%I:%M %p')
        device_att_cache['punches_by_date'] = by_date
        device_att_cache['all_dates'] = all_dates
        device_att_cache['latest_punch'] = latest_p
        device_att_cache['total_device_punches'] = len(punch_pairs)
        device_att_cache['last_new_saved'] = new_saved
        device_att_cache['is_online'] = True
        device_att_cache['last_error'] = ''
        if auto_pushed:
            print(f"Auto-transferred queued IDs to ZKTeco: {auto_pushed}")
        return by_date, all_dates, True
    else:
        print("Device sync error:", last_err)
        device_att_cache['last_sync'] = now
        device_att_cache['is_online'] = False
        device_att_cache['last_error'] = last_err
        return device_att_cache.get('punches_by_date', {}), device_att_cache.get('all_dates', []), False

def _push_recent_punches_to_cloud(days=3):
    """Push recent biometric punches directly to Render cloud API (instant live sync, zero redeploy wait)."""
    if os.environ.get('RENDER'):
        return False, 0, 'Already on cloud'
    try:
        import requests
        cutoff = (bd_now().date() - timedelta(days=days)).strftime('%Y-%m-%d')
        conn = get_db()
        rows = conn.execute(
            "SELECT emp_pin, punch_time FROM biometric_punches WHERE punch_date >= ? ORDER BY punch_time ASC",
            (cutoff,)
        ).fetchall()
        conn.close()
        if not rows:
            return True, 0, 'No recent punches'
        payload = {'punches': [[str(r[0]), str(r[1])] for r in rows]}
        resp = requests.post(
            f"{CLOUD_RENDER_URL}/api/cloud/push-punches",
            json=payload,
            headers={'X-Sync-Key': CLOUD_SYNC_KEY},
            timeout=20
        )
        if resp.status_code == 200:
            data = resp.json()
            if data.get('success'):
                now_str = bd_now().strftime('%I:%M %p')
                device_att_cache['last_cloud_push'] = now_str
                device_att_cache['cloud_push_ok'] = True
                device_att_cache['last_cloud_inserted'] = int(data.get('inserted', 0))
                return True, int(data.get('inserted', 0)), now_str
        return False, 0, f"HTTP {resp.status_code}"
    except Exception as ex:
        device_att_cache['cloud_push_ok'] = False
        return False, 0, str(ex)


def _publish_db_to_github(sync_device_first=False):
    """Stage and push ONLY personal_files.db to GitHub origin/main if changed (keeps Render DB permanently backed up)."""
    if os.environ.get('RENDER'):
        return False, False, 'এই অপশনটি শুধুমাত্র অফিসের লোকাল পিসি থেকে কাজ করে।'
    import subprocess, shutil
    if not online_publish_lock.acquire(blocking=False):
        return False, False, 'আরেকটি অনলাইন সিঙ্ক ইতিমধ্যেই চলছে, অনুগ্রহ করে একটু পর চেষ্টা করুন।'
    try:
        repo_dir = os.path.dirname(os.path.abspath(__file__))
        env = os.environ.copy()
        local_app = env.get('LOCALAPPDATA', '')
        extra_paths = [
            os.path.join(local_app, 'Programs', 'Git', 'cmd'),
            os.path.join(local_app, 'Programs', 'Git', 'bin'),
            r'C:\Program Files\Git\cmd',
            r'C:\Program Files (x86)\Git\cmd',
            os.path.join(local_app, 'Programs', 'gh', 'bin'),
        ]
        env['PATH'] = os.pathsep.join([p for p in extra_paths if p and os.path.isdir(p)] + [env.get('PATH', '')])

        # Resolve absolute git.exe path (Windows CreateProcess ignores custom env['PATH'] for bare 'git')
        git_exe = shutil.which('git', path=env['PATH']) or shutil.which('git.exe', path=env['PATH'])
        if not git_exe:
            return False, False, 'পিসিতে Git (git.exe) পাওয়া যায়নি। অনুগ্রহ করে Git ইনস্টল চেক করুন।'

        if sync_device_first:
            try:
                sync_punches_from_device(force=True)
            except Exception:
                pass

        # Also push recent punches immediately to live Render memory/DB so user sees them right away
        _push_recent_punches_to_cloud(days=3)

        # Check if personal_files.db actually changed
        st_res = subprocess.run([git_exe, 'status', '--porcelain', 'personal_files.db'], cwd=repo_dir, env=env, capture_output=True, text=True)
        if not (st_res.stdout or '').strip():
            # Even if DB clean, check if local branch has unpushed commits
            ahead_res = subprocess.run([git_exe, 'rev-list', '--count', 'origin/main..HEAD'], cwd=repo_dir, env=env, capture_output=True, text=True)
            ahead_cnt = int((ahead_res.stdout or '0').strip() or '0') if ahead_res.returncode == 0 else 0
            if ahead_cnt == 0:
                now_str = bd_now().strftime('%I:%M %p')
                device_att_cache['last_github_sync'] = now_str
                return True, False, 'ডাটাবেজে কোনো নতুন পরিবর্তন নেই — অনলাইন ইতিমধ্যেই আপডেটেড আছে।'

        subprocess.run([git_exe, 'add', 'personal_files.db'], cwd=repo_dir, env=env, check=True, capture_output=True, text=True)
        diff_res = subprocess.run([git_exe, 'diff', '--cached', '--quiet', 'personal_files.db'], cwd=repo_dir, env=env)
        if diff_res.returncode != 0:
            ts = bd_now().strftime('%Y-%m-%d %I:%M %p')
            subprocess.run(
                [git_exe, 'commit', '-m', f'chore: Auto-sync latest HR database & punches ({ts})'],
                cwd=repo_dir, env=env, check=True, capture_output=True, text=True
            )

        push_res = subprocess.run(
            [git_exe, 'push', 'origin', 'main'],
            cwd=repo_dir, env=env, capture_output=True, text=True, timeout=120
        )
        if push_res.returncode != 0:
            err_txt = (push_res.stderr or push_res.stdout or 'Unknown git push error').strip()
            return False, False, f'GitHub পুশ ব্যর্থ হয়েছে: {err_txt}'

        now_str = bd_now().strftime('%I:%M %p')
        device_att_cache['last_github_sync'] = now_str
        return True, True, 'সর্বশেষ ডাটাবেজ ও হাজিরা GitHub-এ সফলভাবে পুশ হয়েছে! ১-২ মিনিটের মধ্যে অনলাইন (fair-poly-hr-system.onrender.com) অটো-আপডেট হয়ে লোকালের সমান হয়ে যাবে।'
    except Exception as e:
        return False, False, f'অনলাইন সিঙ্ক ব্যর্থ হয়েছে: {str(e)}'
    finally:
        online_publish_lock.release()


def _zk_auto_sync_daemon():
    """
    Background auto-sync worker (runs on office PC only):
    1. Every 90s: checks ZKTeco machine on LAN; when reachable, saves new punches to personal_files.db
       and flushes any queued new employee IDs.
    2. Every 5 min (or right after new punches): pushes recent punches live to Render cloud API (instant!).
    3. Every 30 min: if personal_files.db changed, auto-commits & pushes personal_files.db to GitHub
       so Render keeps permanent backups of all workers, manual entries, payroll, and punches!
    """
    import time
    time.sleep(10)  # Let Flask finish starting up
    last_full_sync = 0
    last_cloud_push = 0
    last_github_backup = 0
    while True:
        try:
            if device_att_cache.get('auto_sync_enabled', True) and not os.environ.get('RENDER'):
                device_att_cache['last_auto_check'] = bd_now().strftime('%I:%M %p')
                ip, port = get_zk_device_config()
                synced_now = False
                # 1. Ultra-lightweight 1.2s probe (zero load when offline!)
                if _tcp_port_probe(ip, port, timeout=1.2):
                    now = time.time()
                    has_pending = len(_get_pending_transfer_ids()) > 0
                    # Full sync every 5 minutes, OR immediately if device just came back online or IDs are queued!
                    if (not device_att_cache.get('is_online')) or has_pending or (now - last_full_sync >= 300):
                        _, _, ok = sync_punches_from_device(force=True)
                        if ok:
                            last_full_sync = time.time()
                            synced_now = True
                else:
                    device_att_cache['is_online'] = False

                # 2. Instant Live Cloud Punch Push (every 5 min or right after device sync)
                now = time.time()
                if synced_now or (now - last_cloud_push >= 300):
                    ok_cp, _, _ = _push_recent_punches_to_cloud(days=3)
                    if ok_cp:
                        last_cloud_push = time.time()

                # 3. Permanent GitHub DB Auto-Backup (every 30 min, only if personal_files.db changed)
                if now - last_github_backup >= 1800:
                    ok_gh, pushed, msg_gh = _publish_db_to_github(sync_device_first=False)
                    if ok_gh:
                        last_github_backup = time.time()
                        if pushed:
                            print("Auto-synced personal_files.db to GitHub:", msg_gh)
        except Exception as ex:
            print("Auto-sync daemon error:", ex)
        time.sleep(90)

_auto_sync_started = False
def start_zk_auto_sync_once():
    global _auto_sync_started
    if _auto_sync_started or os.environ.get('RENDER'):
        return
    _auto_sync_started = True
    t = threading.Thread(target=_zk_auto_sync_daemon, daemon=True, name='zk-auto-sync')
    t.start()

@app.route('/api/zk-discover', methods=['POST', 'GET'])
def api_zk_discover():
    """Fast 1.5s parallel LAN scan (x.x.x.1-254, port 4370) to auto-find ZKTeco machine if its IP changed."""
    import socket, concurrent.futures
    cur_ip, cur_port = get_zk_device_config()
    parts = cur_ip.split('.')
    prefix = '.'.join(parts[:3]) if len(parts) == 4 else '192.168.0'

    def probe(host_num):
        ip = f"{prefix}.{host_num}"
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(0.55)
        try:
            if s.connect_ex((ip, cur_port)) == 0:
                return ip
        except Exception:
            pass
        finally:
            try:
                s.close()
            except Exception:
                pass
        return None

    with concurrent.futures.ThreadPoolExecutor(max_workers=80) as ex:
        found_ips = [ip for ip in ex.map(probe, range(1, 255)) if ip]

    if not found_ips:
        return jsonify({
            'success': False,
            'found': [],
            'subnet': f'{prefix}.1-254',
            'message': f'পুরো নেটওয়ার্ক ({prefix}.1–254, পোর্ট {cur_port}) স্ক্যান করে কোনো ZKTeco মেশিন পাওয়া যায়নি। মেশিনের LAN কেবল, সুইচ ও পাওয়ার চেক করুন।'
        })

    best_ip = found_ips[0]
    # Save discovered IP automatically if different
    if best_ip != cur_ip:
        conn = get_db()
        conn.execute("UPDATE factory_settings SET zk_device_ip = ? WHERE id = 1", (best_ip,))
        conn.commit()
        conn.close()
    # Trigger immediate sync!
    by_date, _, ok = sync_punches_from_device(force=True)
    total_saved, latest_db_p, total_days = get_biometric_db_stats()
    return jsonify({
        'success': True,
        'found': found_ips,
        'selected_ip': best_ip,
        'synced': ok,
        'total_saved_punches': total_saved,
        'latest_punch': fmt_dt_ampm(latest_db_p),
        'message': f'মেশিন খুঁজে পাওয়া গেছে: {best_ip}:{cur_port}! স্বয়ংক্রিয়ভাবে IP সেভ ও {total_saved}টি পাঞ্চ সিঙ্ক হয়েছে।'
    })

@app.route('/api/zk-transfer-user', methods=['POST'])
def api_zk_transfer_user():
    """
    Transfer a newly added employee (ID + Name + optional RFID Card) or all missing DB employees
    (or all employees with saved RFID cards when sync_all_cards=True) to the ZKTeco F19/ID machine
    using pyzk set_user(), preserving existing users and fingerprints.
    """
    data = request.json or {}
    emp_id_arg = str(data.get('emp_id', '')).strip()
    all_missing = bool(data.get('all_missing', False))
    sync_all_cards = bool(data.get('sync_all_cards', False))
    card_override_present = ('card_no' in data)
    card_override_raw = str(data.get('card_no', '') or '').strip() if card_override_present else None

    if card_override_present and card_override_raw:
        c_int_chk, c_err = _parse_rfid_card_int(card_override_raw)
        if c_int_chk is None:
            return jsonify({'success': False, 'message': c_err}), 400

    conn_db = get_db()
    cur_db = conn_db.cursor()
    if sync_all_cards:
        rows = cur_db.execute("""
            SELECT emp_id_en, name_en, name_bn, rfid_card_no
            FROM employees
            WHERE rfid_card_no IS NOT NULL AND TRIM(rfid_card_no) != ''
            ORDER BY CAST(emp_id_en AS INTEGER) ASC
        """).fetchall()
    elif all_missing:
        rows = cur_db.execute("SELECT emp_id_en, name_en, name_bn, rfid_card_no FROM employees ORDER BY CAST(emp_id_en AS INTEGER) ASC").fetchall()
    elif emp_id_arg:
        rows = cur_db.execute(
            "SELECT emp_id_en, name_en, name_bn, rfid_card_no FROM employees WHERE emp_id_en = ? OR emp_id_bn = ?",
            (emp_id_arg, emp_id_arg)
        ).fetchall()
    else:
        conn_db.close()
        return jsonify({'success': False, 'message': 'কর্মীর আইডি দেওয়া হয়নি।'}), 400

    # If single transfer with explicit card_no, persist card_no in DB first
    if rows and emp_id_arg and card_override_present and not all_missing and not sync_all_cards:
        clean_card_str = re.sub(r'[^0-9]', '', card_override_raw or '')
        if clean_card_str:
            c_int_val, _ = _parse_rfid_card_int(clean_card_str)
            dup = cur_db.execute(
                "SELECT emp_id_en, name_en FROM employees WHERE CAST(rfid_card_no AS INTEGER) = ? AND rfid_card_no != '' AND emp_id_en != ?",
                (c_int_val, str(rows[0][0]).strip())
            ).fetchone()
            if dup:
                conn_db.close()
                return jsonify({
                    'success': False,
                    'message': f'এই কার্ড নম্বর ({clean_card_str}) ইতিমধ্যেই কর্মী ID {dup[0]} ({dup[1]})-এর নামে সেভ করা আছে!'
                }), 409
        cur_db.execute("UPDATE employees SET rfid_card_no = ? WHERE emp_id_en = ?", (clean_card_str, str(rows[0][0]).strip()))
        conn_db.commit()
        rows = cur_db.execute(
            "SELECT emp_id_en, name_en, name_bn, rfid_card_no FROM employees WHERE emp_id_en = ?",
            (str(rows[0][0]).strip(),)
        ).fetchall()
    conn_db.close()

    if not rows:
        if sync_all_cards:
            return jsonify({'success': False, 'message': 'সফটওয়্যারে এখনো কোনো কর্মীর RFID কার্ড নম্বর এন্ট্রি করা হয়নি।'}), 400
        return jsonify({'success': False, 'message': f'ডাটাবেজে আইডি {emp_id_arg} পাওয়া যায়নি। আগে কর্মী সংরক্ষণ (Save) করুন।'}), 404

    device_ip, device_port = get_zk_device_config()
    transferred = []
    already_existed = []
    failed = []
    last_err = ''

    with zk_sync_lock:
        zk_conn, last_err = _connect_zk_fast(device_ip, device_port, transfer_timeout=15)

        if not zk_conn:
            # Auto-queue pending IDs so the background auto-sync pushes ID + Card the moment the machine comes online!
            queued_pins = [str(r[0]).strip() for r in rows if r[0] and str(r[0]).strip().isdigit()]
            if (not all_missing or sync_all_cards) and queued_pins:
                _queue_pending_transfers(queued_pins)
                return jsonify({
                    'success': True,
                    'queued': True,
                    'pending_count': len(_get_pending_transfer_ids()),
                    'message': f'মেশিন ({device_ip}) এখন অফলাইন ({last_err})। তবে কর্মী ID ও কার্ড নম্বর ({", ".join(queued_pins[:6])}{"..." if len(queued_pins) > 6 else ""}) ডাটাবেজ ও অটো-কিউতে সেভ রাখা হয়েছে — মেশিন অনলাইন হওয়ামাত্রই স্বয়ংক্রিয়ভাবে ট্রান্সফার হয়ে যাবে!'
                })
            return jsonify({
                'success': False,
                'message': f'মেশিনে ({device_ip}:{device_port}) কানেক্ট করা যায়নি ({last_err or "অফলাইন"})। মেশিনের LAN কেবল/পাওয়ার চেক করুন অথবা "🔍 অটো-খুঁজুন" বাটনে ক্লিক করুন।'
            }), 503

        try:
            existing_users = zk_conn.get_users() or []
            existing_by_pin = {str(u.user_id).strip(): u for u in existing_users}
            used_uids = {int(u.uid) for u in existing_users if u.uid is not None}
            next_uid = (max(used_uids) + 1) if used_uids else 1

            for r in rows:
                pin = str(r[0] or '').strip()
                if not pin or not pin.isdigit():
                    continue
                raw_name = str(r[1] or r[2] or f'EMP {pin}')
                ascii_name = re.sub(r'[^\x20-\x7E]', '', raw_name).strip()[:24] or f'EMP {pin}'
                db_card_str = str(r[3] or '').strip()
                db_card_int, _ = _parse_rfid_card_int(db_card_str)
                if db_card_int is None:
                    db_card_int = 0

                if pin in existing_by_pin:
                    if all_missing and not sync_all_cards:
                        already_existed.append(pin)
                        continue
                    # Explicit single transfer or sync_all_cards: preserve existing uid & fingerprints, update card!
                    u = existing_by_pin[pin]
                    if card_override_present:
                        final_card = db_card_int  # allows explicitly setting or clearing card to 0
                    else:
                        final_card = db_card_int if db_card_int > 0 else int(u.card or 0)
                    try:
                        zk_conn.set_user(
                            uid=int(u.uid),
                            name=ascii_name,
                            privilege=int(u.privilege or 0),
                            password=str(u.password or ''),
                            group_id=str(u.group_id or ''),
                            user_id=pin,
                            card=final_card
                        )
                        transferred.append({'emp_id': pin, 'name': ascii_name, 'uid': int(u.uid), 'card': final_card, 'updated': True})
                    except Exception as ex:
                        failed.append({'emp_id': pin, 'error': str(ex)})
                else:
                    while next_uid in used_uids:
                        next_uid += 1
                    try:
                        zk_conn.set_user(
                            uid=next_uid,
                            name=ascii_name,
                            privilege=0,
                            password='',
                            group_id='',
                            user_id=pin,
                            card=db_card_int
                        )
                        used_uids.add(next_uid)
                        transferred.append({'emp_id': pin, 'name': ascii_name, 'uid': next_uid, 'card': db_card_int, 'updated': False})
                        next_uid += 1
                    except Exception as ex:
                        failed.append({'emp_id': pin, 'error': str(ex)})
        finally:
            try:
                zk_conn.disconnect()
            except Exception:
                pass

    if sync_all_cards:
        if transferred:
            msg = f'মোট {len(transferred)} জন কর্মীর RFID কার্ড সফলভাবে মেশিনে ({device_ip}) পাঠানো হয়েছে! (ব্যর্থ: {len(failed)} জন)। এখন তারা কার্ড পাঞ্চ করে হাজিরা দিতে পারবেন।'
        else:
            msg = f'কোনো কার্ড মেশিনে পাঠানো যায়নি ({failed[0]["error"] if failed else "অজানা ত্রুটি"})।'
    elif all_missing:
        if transferred:
            msg = f'মোট {len(transferred)} জন নতুন কর্মীর ID ও কার্ড সফলভাবে মেশিনে ({device_ip}) ট্রান্সফার হয়েছে! (আগে থেকেই ছিল: {len(already_existed)} জন)।'
        else:
            msg = f'সকল কর্মীর ID ({len(already_existed)} জন) আগে থেকেই মেশিনে ({device_ip}) রয়েছে — নতুন কোনো ID বাকি নেই।'
    else:
        if transferred:
            t = transferred[0]
            action_txt = 'আপডেট' if t['updated'] else 'ট্রান্সফার'
            card_note = f' | কার্ড নং: {t["card"]}' if t.get('card') else ''
            msg = f'কর্মী ID {t["emp_id"]} ({t["name"]}{card_note}) সফলভাবে মেশিনে ({device_ip}) {action_txt} হয়েছে (Slot #{t["uid"]})!'
        else:
            err_txt = failed[0]['error'] if failed else 'অজানা ত্রুটি'
            return jsonify({'success': False, 'message': f'ID ট্রান্সফার ব্যর্থ হয়েছে: {err_txt}', 'failed': failed}), 500

    return jsonify({
        'success': True,
        'message': msg,
        'transferred': transferred,
        'already_existed_count': len(already_existed),
        'failed': failed
    })


@app.route('/api/zk-cards', methods=['GET'])
def api_zk_cards_list():
    """List all employees with their saved RFID card numbers; with ?live=1 also reads current cards from the ZKTeco machine."""
    include_live = str(request.args.get('live', '0')).strip().lower() in ('1', 'true', 'yes')
    conn_db = get_db()
    rows = conn_db.execute("""
        SELECT id, emp_id_en, name_en, name_bn, designation_en, section_en, rfid_card_no
        FROM employees
        ORDER BY CAST(emp_id_en AS INTEGER) ASC
    """).fetchall()
    conn_db.close()

    machine_cards = {}
    machine_online = False
    machine_err = ''
    device_ip, device_port = get_zk_device_config()

    if include_live:
        with zk_sync_lock:
            zk_conn, machine_err = _connect_zk_fast(device_ip, device_port, transfer_timeout=10)
            if zk_conn:
                machine_online = True
                try:
                    for u in (zk_conn.get_users() or []):
                        pin = str(u.user_id).strip()
                        c_val = int(u.card or 0)
                        machine_cards[pin] = {'uid': int(u.uid or 0), 'card': str(c_val) if c_val > 0 else ''}
                except Exception as ex:
                    machine_err = str(ex)
                finally:
                    try:
                        zk_conn.disconnect()
                    except Exception:
                        pass

    pending_set = set(_get_pending_transfer_ids())
    items = []
    cards_assigned = 0
    for r in rows:
        pin = str(r['emp_id_en'] or '').strip()
        c_db = str(r['rfid_card_no'] or '').strip()
        if c_db:
            cards_assigned += 1
        m_info = machine_cards.get(pin) if include_live else None
        items.append({
            'id': r['id'],
            'emp_id': pin,
            'name': r['name_en'] or r['name_bn'] or f'Emp {pin}',
            'name_bn': r['name_bn'] or '',
            'designation': r['designation_en'] or '',
            'section': r['section_en'] or '',
            'rfid_card_no': c_db,
            'machine_card_no': (m_info['card'] if m_info else None),
            'in_machine': (pin in machine_cards) if include_live else None,
            'pending_sync': pin in pending_set
        })

    return jsonify({
        'success': True,
        'device_ip': device_ip,
        'device_port': device_port,
        'live_checked': include_live,
        'machine_online': machine_online,
        'machine_error': machine_err,
        'total_employees': len(items),
        'cards_assigned': cards_assigned,
        'pending_count': len(pending_set),
        'employees': items
    })


@app.route('/api/zk-cards/save', methods=['POST'])
def api_zk_cards_save():
    """Save an employee's RFID card number in DB and optionally push it immediately to the ZKTeco machine."""
    data = request.json or {}
    emp_id_arg = str(data.get('emp_id', '')).strip()
    card_raw = str(data.get('card_no', '') or '').strip()
    push_now = bool(data.get('push_to_machine', True))

    if not emp_id_arg:
        return jsonify({'success': False, 'message': 'কর্মীর আইডি নির্বাচন করুন।'}), 400

    clean_card = re.sub(r'[^0-9]', '', card_raw)
    card_int, err_msg = _parse_rfid_card_int(clean_card)
    if card_int is None:
        return jsonify({'success': False, 'message': err_msg}), 400

    conn_db = get_db()
    cur_db = conn_db.cursor()
    row = cur_db.execute(
        "SELECT id, emp_id_en, name_en, name_bn FROM employees WHERE emp_id_en = ? OR emp_id_bn = ?",
        (emp_id_arg, emp_id_arg)
    ).fetchone()
    if not row:
        conn_db.close()
        return jsonify({'success': False, 'message': f'কর্মী ID {emp_id_arg} ডাটাবেজে পাওয়া যায়নি।'}), 404

    pin = str(row['emp_id_en']).strip()
    emp_name = row['name_en'] or row['name_bn'] or f'EMP {pin}'

    if clean_card:
        dup = cur_db.execute(
            "SELECT emp_id_en, name_en FROM employees WHERE CAST(rfid_card_no AS INTEGER) = ? AND rfid_card_no != '' AND emp_id_en != ?",
            (card_int, pin)
        ).fetchone()
        if dup:
            conn_db.close()
            return jsonify({
                'success': False,
                'message': f'এই কার্ড নম্বর ({clean_card}) ইতিমধ্যেই কর্মী ID {dup[0]} ({dup[1]})-এর নামে এন্ট্রি করা আছে!'
            }), 409

    cur_db.execute("UPDATE employees SET rfid_card_no = ? WHERE id = ?", (clean_card, row['id']))
    conn_db.commit()
    conn_db.close()

    if not push_now:
        lbl = f'কার্ড নং {clean_card}' if clean_card else 'কার্ড মুছে ফেলা'
        return jsonify({
            'success': True,
            'pushed': False,
            'queued': False,
            'emp_id': pin,
            'card_no': clean_card,
            'message': f'কর্মী ID {pin} ({emp_name})-এর {lbl} সফটওয়্যারে সংরক্ষণ হয়েছে।'
        })

    # Push immediately to ZKTeco machine (or auto-queue if offline)
    device_ip, device_port = get_zk_device_config()
    ascii_name = re.sub(r'[^\x20-\x7E]', '', str(emp_name)).strip()[:24] or f'EMP {pin}'
    with zk_sync_lock:
        zk_conn, last_err = _connect_zk_fast(device_ip, device_port, transfer_timeout=15)
        if not zk_conn:
            _queue_pending_transfers([pin])
            return jsonify({
                'success': True,
                'pushed': False,
                'queued': True,
                'emp_id': pin,
                'card_no': clean_card,
                'message': f'কার্ড নং {clean_card or "(খালি)"} সফটওয়্যারে সেভ হয়েছে! মেশিন ({device_ip}) এখন অফলাইন ({last_err}), তাই অটো-কিউতে রাখা হয়েছে — মেশিন অনলাইন হলেই অটোমেটিক চলে যাবে।'
            })
        try:
            existing_users = zk_conn.get_users() or []
            existing_by_pin = {str(u.user_id).strip(): u for u in existing_users}
            used_uids = {int(u.uid) for u in existing_users if u.uid is not None}
            if pin in existing_by_pin:
                u = existing_by_pin[pin]
                uid_used = int(u.uid)
                zk_conn.set_user(
                    uid=uid_used,
                    name=ascii_name,
                    privilege=int(u.privilege or 0),
                    password=str(u.password or ''),
                    group_id=str(u.group_id or ''),
                    user_id=pin,
                    card=card_int
                )
            else:
                uid_used = (max(used_uids) + 1) if used_uids else 1
                zk_conn.set_user(
                    uid=uid_used,
                    name=ascii_name,
                    privilege=0,
                    password='',
                    group_id='',
                    user_id=pin,
                    card=card_int
                )
            _clear_pending_transfers([pin])
        except Exception as ex:
            return jsonify({
                'success': False,
                'message': f'সফটওয়্যারে সেভ হয়েছে কিন্তু মেশিনে পাঠাতে ত্রুটি হয়েছে: {str(ex)}'
            }), 500
        finally:
            try:
                zk_conn.disconnect()
            except Exception:
                pass

    action_txt = f'কার্ড নং {clean_card} মেশিনে ({device_ip}) পাঠানো হয়েছে' if clean_card else f'মেশিন ({device_ip}) থেকে কার্ড সরানো হয়েছে'
    return jsonify({
        'success': True,
        'pushed': True,
        'queued': False,
        'emp_id': pin,
        'card_no': clean_card,
        'uid': uid_used,
        'message': f'কর্মী ID {pin} ({emp_name})-এর {action_txt} (Slot #{uid_used})! এখন কার্ড পাঞ্চ করলেই হাজিরা উঠবে।'
    })


@app.route('/api/zk-cards/import-from-machine', methods=['POST'])
def api_zk_cards_import():
    """Read existing RFID card numbers enrolled on the ZKTeco machine and import them into employees.rfid_card_no."""
    device_ip, device_port = get_zk_device_config()
    with zk_sync_lock:
        zk_conn, last_err = _connect_zk_fast(device_ip, device_port, transfer_timeout=15)
        if not zk_conn:
            return jsonify({
                'success': False,
                'message': f'মেশিনে ({device_ip}:{device_port}) কানেক্ট করা যায়নি ({last_err or "অফলাইন"})।'
            }), 503
        try:
            users = zk_conn.get_users() or []
        finally:
            try:
                zk_conn.disconnect()
            except Exception:
                pass

    conn_db = get_db()
    cur_db = conn_db.cursor()
    imported = 0
    found_on_machine = 0
    for u in users:
        pin = str(u.user_id).strip()
        c_val = int(u.card or 0)
        if c_val > 0:
            found_on_machine += 1
            res = cur_db.execute("UPDATE employees SET rfid_card_no = ? WHERE emp_id_en = ?", (str(c_val), pin))
            if res.rowcount > 0:
                imported += 1
    conn_db.commit()
    conn_db.close()

    return jsonify({
        'success': True,
        'found_on_machine': found_on_machine,
        'imported': imported,
        'message': f'মেশিন ({device_ip}) থেকে মোট {found_on_machine}টি কার্ড পাওয়া গেছে এবং {imported} জন কর্মীর কার্ড সফটওয়্যারে সিঙ্ক হয়েছে।'
    })

@app.route('/api/manual-attendance', methods=['GET', 'POST', 'DELETE'])
def api_manual_attendance():
    """Create, update, list, or delete manual In/Out entries and Friday Duty records."""
    conn = get_db()
    cur = conn.cursor()

    if request.method == 'GET':
        date_arg = request.args.get('date', '').strip()
        emp_arg = request.args.get('emp_id', '').strip()
        sql = "SELECT * FROM manual_attendance WHERE 1=1"
        params = []
        if date_arg:
            sql += " AND att_date = ?"
            params.append(date_arg)
        if emp_arg:
            sql += " AND emp_id = ?"
            params.append(emp_arg)
        sql += " ORDER BY att_date DESC, CAST(emp_id AS INTEGER) ASC"
        rows = [dict(r) for r in cur.execute(sql, params).fetchall()]
        conn.close()
        return jsonify({'success': True, 'records': rows})

    if request.method == 'DELETE':
        data = request.json or {}
        emp_id = str(data.get('emp_id') or request.args.get('emp_id', '')).strip()
        att_date = str(data.get('att_date') or request.args.get('att_date', '')).strip()
        att_end_date = str(data.get('att_end_date') or request.args.get('att_end_date', '')).strip()
        if not emp_id or not att_date:
            conn.close()
            return jsonify({'success': False, 'message': 'emp_id এবং att_date প্রয়োজন।'}), 400
        if att_end_date and att_end_date >= att_date:
            cur.execute("DELETE FROM manual_attendance WHERE emp_id = ? AND att_date >= ? AND att_date <= ?", (emp_id, att_date, att_end_date))
            deleted = cur.rowcount
            conn.commit()
            conn.close()
            return jsonify({'success': True, 'deleted': deleted, 'message': f'আইডি {emp_id} ({att_date} থেকে {att_end_date}) এর মোট {deleted} দিনের ম্যানুয়াল এন্ট্রি মুছে ফেলা হয়েছে।'})
        cur.execute("DELETE FROM manual_attendance WHERE emp_id = ? AND att_date = ?", (emp_id, att_date))
        deleted = cur.rowcount
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'deleted': deleted, 'message': f'আইডি {emp_id} ({att_date}) এর ম্যানুয়াল এন্ট্রি মুছে ফেলা হয়েছে।'})

    # POST: save single-day, multi-day range (e.g. new worker 15-20 days), or bulk (section / emp_ids) manual attendance / Friday duty
    data = request.json or {}
    att_date = str(data.get('att_date', '')).strip()
    att_end_date = str(data.get('att_end_date') or data.get('to_date') or '').strip()
    shift_type = str(data.get('shift_type', 'Day')).strip()
    if shift_type not in ('Day', 'Night'):
        shift_type = 'Day'
    in_time = str(data.get('in_time', '')).strip()
    out_time = str(data.get('out_time', '')).strip()
    note = str(data.get('note', '')).strip()

    if not att_date:
        conn.close()
        return jsonify({'success': False, 'message': 'তারিখ নির্বাচন করুন।'}), 400
    try:
        dt_start = datetime.strptime(att_date, '%Y-%m-%d').date()
    except Exception:
        conn.close()
        return jsonify({'success': False, 'message': 'তারিখের ফরম্যাট সঠিক নয় (YYYY-MM-DD)।'}), 400

    dt_end = dt_start
    is_range = False
    if att_end_date:
        try:
            dt_end = datetime.strptime(att_end_date, '%Y-%m-%d').date()
            if dt_end < dt_start:
                dt_end = dt_start
            is_range = (dt_end > dt_start)
        except Exception:
            conn.close()
            return jsonify({'success': False, 'message': 'শেষ তারিখের ফরম্যাট সঠিক নয় (YYYY-MM-DD)।'}), 400

    total_span = (dt_end - dt_start).days + 1
    if total_span > 62:
        conn.close()
        return jsonify({'success': False, 'message': 'একবারে সর্বোচ্চ ৬২ দিন (২ মাস) পর্যন্ত রেঞ্জ দেওয়া যাবে।'}), 400

    skip_fridays = bool(data.get('skip_fridays', is_range)) if is_range else False
    skip_holidays = bool(data.get('skip_holidays', is_range)) if is_range else False
    skip_existing_punches = bool(data.get('skip_existing_punches', False)) if is_range else False
    explicit_friday_flag = bool(data.get('is_friday_duty', False))
    fri_mode_raw = str(data.get('friday_duty_mode', '') or '').strip().lower()
    friday_duty_mode = fri_mode_raw if fri_mode_raw in ('general', 'ot') else ''
    status_ov_raw = str(data.get('status_override', '') or '').strip().lower()
    status_override = 'Absent' if status_ov_raw == 'absent' else 'Present'
    is_manual_absent = (status_override == 'Absent')
    _ensure_friday_duty_schema(conn)

    ot_raw = data.get('ot_hours_override', '')
    ot_override = None
    if ot_raw is not None and str(ot_raw).strip() != '':
        try:
            ot_override = float(ot_raw)
        except Exception:
            ot_override = None

    target_ids = []
    if data.get('emp_ids') and isinstance(data['emp_ids'], list):
        target_ids = [str(x).strip() for x in data['emp_ids'] if str(x).strip()]
    elif data.get('section') and str(data['section']).strip():
        sec = str(data['section']).strip()
        if sec.lower() == 'all':
            target_ids = [str(r[0]).strip() for r in cur.execute("SELECT emp_id_en FROM employees").fetchall()]
        else:
            target_ids = [str(r[0]).strip() for r in cur.execute(
                "SELECT emp_id_en FROM employees WHERE LOWER(TRIM(section_en)) = LOWER(TRIM(?)) OR LOWER(TRIM(section_bn)) = LOWER(TRIM(?))",
                (sec, sec)
            ).fetchall()]
    elif data.get('emp_id'):
        target_ids = [str(data['emp_id']).strip()]

    if not target_ids:
        conn.close()
        return jsonify({'success': False, 'message': 'কমপক্ষে একজন কর্মী বা সেকশন নির্বাচন করুন।'}), 400

    hmap = _get_active_holidays_map(conn) if skip_holidays else {}

    # Optional: lookup existing biometric punch dates in range so we don't overwrite real punches if requested
    existing_punch_pairs = set()
    if skip_existing_punches and target_ids:
        start_iso = dt_start.strftime('%Y-%m-%d')
        end_iso = dt_end.strftime('%Y-%m-%d')
        try:
            for pr in cur.execute("""
                SELECT DISTINCT TRIM(emp_id) AS eid, substr(punch_time, 1, 10) AS pdate
                FROM biometric_punches
                WHERE substr(punch_time, 1, 10) >= ? AND substr(punch_time, 1, 10) <= ?
            """, (start_iso, end_iso)).fetchall():
                existing_punch_pairs.add((str(pr['eid']).strip(), str(pr['pdate']).strip()))
        except Exception:
            pass

    saved_entries = 0
    saved_dates_set = set()
    skipped_fri_days = 0
    skipped_hol_days = 0
    skipped_punch_entries = 0

    cur_d = dt_start
    while cur_d <= dt_end:
        d_iso = cur_d.strftime('%Y-%m-%d')
        is_fri = (cur_d.weekday() == 4)
        if skip_fridays and is_fri:
            skipped_fri_days += 1
            cur_d += timedelta(days=1)
            continue
        if skip_holidays and (cur_d in hmap):
            skipped_hol_days += 1
            cur_d += timedelta(days=1)
            continue

        row_is_fri_duty = 0 if is_manual_absent else (1 if (is_fri or (not is_range and explicit_friday_flag)) else 0)
        row_fri_mode = '' if is_manual_absent else ((friday_duty_mode or 'general') if row_is_fri_duty else '')
        row_in_time = '' if is_manual_absent else in_time
        row_out_time = '' if is_manual_absent else out_time
        row_ot_ov = 0.0 if is_manual_absent else ot_override
        for eid in target_ids:
            if not is_manual_absent and skip_existing_punches and (eid, d_iso) in existing_punch_pairs:
                skipped_punch_entries += 1
                continue
            cur.execute('''
                INSERT INTO manual_attendance (emp_id, att_date, shift_type, in_time, out_time, is_friday_duty, friday_duty_mode, status_override, ot_hours_override, note, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(emp_id, att_date) DO UPDATE SET
                    shift_type = excluded.shift_type,
                    in_time = excluded.in_time,
                    out_time = excluded.out_time,
                    is_friday_duty = excluded.is_friday_duty,
                    friday_duty_mode = excluded.friday_duty_mode,
                    status_override = excluded.status_override,
                    ot_hours_override = excluded.ot_hours_override,
                    note = excluded.note,
                    updated_at = CURRENT_TIMESTAMP
            ''', (eid, d_iso, shift_type, row_in_time, row_out_time, row_is_fri_duty, row_fri_mode, status_override, row_ot_ov, note))
            saved_entries += 1
            saved_dates_set.add(d_iso)
        cur_d += timedelta(days=1)

    conn.commit()
    conn.close()

    if is_range:
        skip_parts = []
        if skipped_fri_days:
            skip_parts.append(f'শুক্রবার {_to_bn_digits(skipped_fri_days)} দিন')
        if skipped_hol_days:
            skip_parts.append(f'হলিডে {_to_bn_digits(skipped_hol_days)} দিন')
        if skipped_punch_entries:
            skip_parts.append(f'আগের পাঞ্চ {_to_bn_digits(skipped_punch_entries)} টি')
        skip_note = f' ({", ".join(skip_parts)} বাদ দেওয়া হয়েছে)' if skip_parts else ''
        range_lbl = 'ম্যানুয়াল অনুপস্থিত (Absent)' if is_manual_absent else 'ম্যানুয়াল হাজিরা'
        msg = f'{_iso_to_bn_date(att_date)} থেকে {_iso_to_bn_date(att_end_date)} পর্যন্ত {len(target_ids)} জন কর্মীর মোট {len(saved_dates_set)} দিনের ({saved_entries} টি) {range_lbl} সফলভাবে সেভ হয়েছে!{skip_note}'
    else:
        if is_manual_absent:
            duty_lbl = 'ম্যানুয়াল অনুপস্থিত (Absent)'
        elif dt_start.weekday() == 4 or explicit_friday_flag:
            duty_lbl = 'শুক্রবার ওটি ডিউটি (OT)' if friday_duty_mode == 'ot' else 'শুক্রবার জেনারেল ডিউটি (General)'
        else:
            duty_lbl = 'ম্যানুয়াল ইন/আউট'
        msg = f'{att_date} তারিখে মোট {len(target_ids)} জন কর্মীর {duty_lbl} সফলভাবে সংরক্ষিত হয়েছে!'

    return jsonify({
        'success': True,
        'count': saved_entries,
        'worker_count': len(target_ids),
        'days_saved': len(saved_dates_set),
        'skipped_fridays': skipped_fri_days,
        'skipped_holidays': skipped_hol_days,
        'skipped_punches': skipped_punch_entries,
        'att_date': att_date,
        'att_end_date': dt_end.strftime('%Y-%m-%d'),
        'message': msg
    })

@app.route('/api/import-usb-punches', methods=['POST'])
def api_import_usb_punches():
    """Import ZKTeco USB pendrive attlog.dat / .txt / .csv directly into biometric_punches."""
    if 'file' not in request.files:
        return jsonify({'success': False, 'message': 'কোনো ফাইল সিলেক্ট করা হয়নি।'}), 400
    f = request.files['file']
    raw = f.read()
    try:
        text = raw.decode('utf-8-sig', errors='ignore')
    except Exception:
        text = raw.decode('latin-1', errors='ignore')

    punch_pairs = []
    dt_formats = (
        '%Y-%m-%d %H:%M:%S',
        '%Y/%m/%d %H:%M:%S',
        '%d/%m/%Y %H:%M:%S',
        '%d-%m-%Y %H:%M:%S',
        '%m/%d/%Y %H:%M:%S',
        '%Y-%m-%d %H:%M',
        '%d/%m/%Y %H:%M',
    )

    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        # ZKTeco *_attlog.dat is tab-separated: PIN \t YYYY-MM-DD HH:MM:SS \t ...
        parts = [p.strip() for p in re.split(r'[\t,;]+', line) if p.strip()]
        if len(parts) < 2:
            continue
        pin = parts[0]
        if not re.match(r'^\d+$', pin):
            continue
        dt_obj = None
        # Check second column, or second+third combined (date + time split by whitespace)
        candidates = [parts[1]]
        if len(parts) >= 3:
            candidates.append(f"{parts[1]} {parts[2]}")
        for cand in candidates:
            for fmt in dt_formats:
                try:
                    dt_obj = datetime.strptime(cand, fmt)
                    break
                except Exception:
                    continue
            if dt_obj:
                break
        if dt_obj:
            punch_pairs.append((pin, dt_obj.strftime('%Y-%m-%d %H:%M:%S')))

    if not punch_pairs:
        return jsonify({'success': False, 'message': 'ফাইলটিতে কোনো সঠিক পাঞ্চ ডেটা পাওয়া যায়নি (ZKTeco attlog.dat বা CSV ফরম্যাট দিন)।'}), 400

    new_saved, total_saved, latest_p = save_punches_to_db(punch_pairs, source='usb_import', device_ip=f.filename or 'usb')
    return jsonify({
        'success': True,
        'parsed_count': len(punch_pairs),
        'new_saved': new_saved,
        'total_saved_punches': total_saved,
        'latest_punch': latest_p,
        'message': f'USB ফাইল থেকে {len(punch_pairs)}টি পাঞ্চ পড়া হয়েছে (নতুন সেভ: {new_saved}টি, মোট স্থায়ী রেকর্ড: {total_saved}টি)।'
    })

@app.route('/api/cloud/push-punches', methods=['POST'])
def api_cloud_push_punches():
    """Receive live biometric punches pushed from the office PC so online Render stays real-time."""
    req_key = request.headers.get('X-Sync-Key', '').strip()
    if not req_key or req_key != CLOUD_SYNC_KEY:
        return jsonify({'success': False, 'error': 'Unauthorized sync key'}), 403
    data = request.get_json(silent=True) or {}
    punches = data.get('punches') or []
    if not isinstance(punches, list):
        return jsonify({'success': False, 'error': 'Invalid payload'}), 400

    inserted = 0
    try:
        conn = get_db()
        cur = conn.cursor()
        for item in punches:
            if not isinstance(item, (list, tuple)) or len(item) < 2:
                continue
            pin = str(item[0]).strip()
            ptime = str(item[1]).strip()
            if not pin or len(ptime) < 19:
                continue
            pdate = ptime[:10]
            cur.execute(
                "INSERT OR IGNORE INTO biometric_punches (emp_pin, punch_time, punch_date, source) VALUES (?, ?, ?, 'cloud_push')",
                (pin, ptime, pdate)
            )
            if cur.rowcount > 0:
                inserted += 1
        conn.commit()
        total_saved = cur.execute("SELECT COUNT(*) FROM biometric_punches").fetchone()[0]
        conn.close()
        device_att_cache['last_cloud_receive'] = bd_now().strftime('%I:%M %p')
        return jsonify({'success': True, 'received': len(punches), 'inserted': inserted, 'total_saved': total_saved})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/sync-zk-device', methods=['POST', 'GET'])
def api_sync_zk_device():
    device_ip, device_port = get_zk_device_config()
    if os.environ.get('RENDER'):
        total_saved, latest_db_p, total_days = get_biometric_db_stats()
        return jsonify({
            'success': True,
            'is_cloud_render': True,
            'device_online': False,
            'device_ip': device_ip,
            'device_port': device_port,
            'message': f'☁️ এটি অনলাইন ক্লাউড সার্ভার (Render)। অফিসের লোকাল পিসি থেকে অটোমেটিক লাইভ পাঞ্চ এখানে সিঙ্ক হয়ে আসে। বর্তমানে {total_saved:,}টি পাঞ্চ ({total_days} দিন, সর্বশেষ: {fmt_dt_ampm(latest_db_p)}) সংরক্ষিত আছে।',
            'today_workers': 0,
            'new_saved': 0,
            'total_saved_punches': total_saved,
            'total_saved_days': total_days,
            'latest_punch': latest_db_p,
            'total_device_punches': 0
        })
    by_date, all_dates, online = sync_punches_from_device(force=True)
    if online:
        _push_recent_punches_to_cloud(days=3)
    total_saved, latest_db_p, total_days = get_biometric_db_stats()
    today_str = bd_now().strftime('%Y-%m-%d')
    today_cnt = len(by_date.get(today_str, {}))
    new_saved = device_att_cache.get('last_new_saved', 0) if online else 0
    return jsonify({
        'success': online,
        'device_online': online,
        'device_ip': device_ip,
        'device_port': device_port,
        'message': (
            f'মেশিন ({device_ip}) থেকে সফলভাবে সিঙ্ক ও ডাটাবেজে স্থায়ীভাবে সেভ হয়েছে এবং অনলাইনেও পাঠানো হয়েছে! '
            f'নতুন পাঞ্চ: {new_saved}টি | আজকের উপস্থিতি: {today_cnt} জন | মোট সংরক্ষিত পাঞ্চ: {total_saved}টি।'
        ) if online else (
            f'মেশিনে ({device_ip}:{device_port}) কানেক্ট করা যায়নি ({device_att_cache.get("last_error") or "অফলাইন"})। '
            f'তবে স্থায়ী ডাটাবেজে {total_saved}টি পুরোনো পাঞ্চ সংরক্ষিত আছে।'
        ),
        'today_workers': today_cnt,
        'new_saved': new_saved,
        'total_saved_punches': total_saved,
        'total_saved_days': total_days,
        'latest_punch': latest_db_p or device_att_cache.get('latest_punch'),
        'total_device_punches': device_att_cache.get('total_device_punches', 0)
    })

@app.route('/api/check-zk-device', methods=['GET', 'POST'])
def check_zk_device():
    device_ip, device_port = get_zk_device_config()
    total_saved, latest_db_p, total_days = get_biometric_db_stats()
    if os.environ.get('RENDER'):
        return jsonify({
            'success': True,
            'is_cloud_render': True,
            'device_ip': device_ip,
            'device_port': device_port,
            'device_online': False,
            'device_name': 'Cloud Live Receiver (Render)',
            'device_users': 0,
            'device_records': 0,
            'zk_db_connected': False,
            'total_saved_punches': total_saved,
            'total_saved_days': total_days,
            'latest_punch': fmt_dt_ampm(latest_db_p),
            'today_punches_count': 0,
            'total_db_punches': total_saved,
            'message': f'☁️ এটি অনলাইন ক্লাউড সার্ভার (Render) — সরাসরি অফিসের প্রাইভেট LAN ({device_ip}:{device_port})-এ পিং করা যায় না। অফিসের লোকাল পিসি থেকে প্রতি ৫ মিনিটে লাইভ পাঞ্চ ও প্রতি ৩০ মিনিটে পূর্ণ ডাটাবেজ অটো-সিঙ্ক হয়।'
        })
    online, dev_name, dev_users, dev_records, err_msg = ping_zk_device_fast()
    zk_db_exists = os.path.exists(ZK_DB_PATH)
    latest_punch = latest_db_p or device_att_cache.get('latest_punch')
    total_punches = total_saved

    if not total_punches and zk_db_exists:
        try:
            zk_conn = sqlite3.connect(ZK_DB_PATH)
            zc = zk_conn.cursor()
            zc.execute("SELECT MAX(punch_time), COUNT(*) FROM att_punches")
            row = zc.fetchone()
            if row:
                latest_punch = latest_punch or row[0]
                total_punches = row[1] or 0
            zk_conn.close()
        except Exception:
            pass

    today_str = datetime.now().strftime('%Y-%m-%d')
    today_cnt = 0
    try:
        b_conn = get_db()
        today_cnt = b_conn.execute("SELECT COUNT(DISTINCT emp_pin) FROM biometric_punches WHERE punch_date = ?", (today_str,)).fetchone()[0]
        b_conn.close()
    except Exception:
        pass

    return jsonify({
        'success': True,
        'device_ip': device_ip,
        'device_port': device_port,
        'device_online': online,
        'device_name': dev_name,
        'device_users': dev_users,
        'device_records': dev_records,
        'zk_db_connected': zk_db_exists,
        'total_saved_punches': total_saved,
        'total_saved_days': total_days,
        'latest_punch': latest_punch,
        'today_punches_count': today_cnt,
        'total_db_punches': total_punches,
        'message': (
            f'ZKTeco {dev_name or "ডিভাইস"} ({device_ip}:{device_port}) সরাসরি অনলাইন ও সচল রয়েছে! '
            f'মেশিনে রেকর্ড: {dev_records}টি (ইউজার: {dev_users} জন) | স্থায়ী ডাটাবেজে সেভ আছে: {total_saved}টি পাঞ্চ।'
            if online else
            f'ডিভাইস ({device_ip}:{device_port}) অফলাইন ({err_msg or "আনরিচেবল"}), তবে স্থানীয় স্থায়ী ডাটাবেজে {total_saved}টি পাঞ্চ ({total_days} দিন) সংরক্ষিত রয়েছে।'
        )
    })

def fmt_ampm(dt_obj):
    """Format a datetime/time object as 12-hour AM/PM string (e.g. '07:57 AM', '05:01 PM')."""
    if not dt_obj:
        return '—'
    return dt_obj.strftime('%I:%M %p')

def fmt_dt_ampm(ts_str):
    """Format 'YYYY-MM-DD HH:MM:SS' as 'YYYY-MM-DD hh:mm AM/PM'."""
    if not ts_str:
        return None
    try:
        return datetime.strptime(str(ts_str).strip()[:19], '%Y-%m-%d %H:%M:%S').strftime('%Y-%m-%d %I:%M %p')
    except Exception:
        return str(ts_str)

def calc_ot_hours(extra_minutes):
    """
    Factory OT Rule:
    After regular shift end, if worked >= 45 mins -> counts as 1 full hour OT.
    Every completed hour counts, and remaining >= 45 mins rounds up to next hour.
    """
    if extra_minutes < 45:
        return 0
    full_hrs = extra_minutes // 60
    rem_mins = extra_minutes % 60
    if rem_mins >= 45:
        return full_hrs + 1
    else:
        return full_hrs


def _calc_friday_ot_hours(in_dt, out_dt):
    """
    Bangladesh Garments Standard Friday OT calculation:
    If total worked span >= 6 hours (360 mins, e.g. 08:00 AM - 05:00 PM = 9h),
    deduct 1 hour (60 mins) lunch break -> 8 hours OT; otherwise count full worked minutes.
    Applies standard 45-min rounding rule via calc_ot_hours().
    """
    if not in_dt or not out_dt or out_dt <= in_dt:
        return 0
    total_mins = int((out_dt - in_dt).total_seconds() // 60)
    net_mins = (total_mins - 60) if total_mins >= 360 else total_mins
    return calc_ot_hours(max(0, net_mins))


_friday_duty_cache = {'loaded': False, 'map': {}}


def _ensure_friday_duty_schema(conn=None):
    own_conn = False
    if conn is None:
        conn = get_db()
        own_conn = True
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS friday_duty_settings (
            friday_date TEXT PRIMARY KEY,
            duty_mode TEXT NOT NULL DEFAULT 'general',
            note TEXT DEFAULT '',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    try:
        cols = [r[1] for r in cur.execute("PRAGMA table_info(manual_attendance)").fetchall()]
        if cols and 'friday_duty_mode' not in cols:
            cur.execute("ALTER TABLE manual_attendance ADD COLUMN friday_duty_mode TEXT DEFAULT ''")
        if cols and 'status_override' not in cols:
            cur.execute("ALTER TABLE manual_attendance ADD COLUMN status_override TEXT DEFAULT ''")
    except Exception:
        pass
    if own_conn:
        conn.commit()
        conn.close()


def _invalidate_friday_duty_cache():
    _friday_duty_cache['loaded'] = False
    _friday_duty_cache['map'] = {}


def _get_friday_duty_modes_map(conn=None):
    if _friday_duty_cache['loaded'] and conn is None:
        return _friday_duty_cache['map']
    own_conn = False
    if conn is None:
        conn = get_db()
        own_conn = True
    _ensure_friday_duty_schema(conn)
    res = {}
    try:
        for r in conn.execute("SELECT friday_date, duty_mode FROM friday_duty_settings").fetchall():
            dk = str(r['friday_date'] or '').strip()
            dm = str(r['duty_mode'] or 'general').strip().lower()
            if dk and dm in ('general', 'ot'):
                res[dk] = dm
    except Exception:
        pass
    if own_conn:
        conn.close()
        _friday_duty_cache['map'] = res
        _friday_duty_cache['loaded'] = True
    return res


@app.route('/api/friday-duty-mode', methods=['GET', 'POST'])
def api_friday_duty_mode():
    """Get or set Friday Duty Mode ('general' vs 'ot') for a specific Friday date."""
    conn = get_db()
    _ensure_friday_duty_schema(conn)
    if request.method == 'GET':
        date_arg = (request.args.get('date') or '').strip()
        fmap = _get_friday_duty_modes_map(conn)
        conn.close()
        return jsonify({
            'success': True,
            'date': date_arg,
            'duty_mode': fmap.get(date_arg, 'general') if date_arg else '',
            'is_explicit': bool(date_arg and date_arg in fmap),
            'all_modes': fmap
        })

    data = request.json or {}
    f_date = (data.get('friday_date') or data.get('date') or '').strip()
    mode = str(data.get('duty_mode') or 'general').strip().lower()
    note = str(data.get('note') or '').strip()

    if not f_date:
        conn.close()
        return jsonify({'success': False, 'message': 'শুক্রবারের তারিখ দেওয়া হয়নি।'}), 400
    try:
        datetime.strptime(f_date, '%Y-%m-%d').date()
    except Exception:
        conn.close()
        return jsonify({'success': False, 'message': 'তারিখের ফরম্যাট সঠিক নয় (YYYY-MM-DD)।'}), 400

    if mode not in ('general', 'ot'):
        conn.close()
        return jsonify({'success': False, 'message': "মোড অবশ্যই 'general' অথবা 'ot' হতে হবে।"}), 400

    conn.execute("""
        INSERT INTO friday_duty_settings (friday_date, duty_mode, note, updated_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(friday_date) DO UPDATE SET
            duty_mode = excluded.duty_mode,
            note = excluded.note,
            updated_at = CURRENT_TIMESTAMP
    """, (f_date, mode, note))
    conn.commit()
    conn.close()
    _invalidate_friday_duty_cache()

    lbl = '⚡ শুক্রবার ওটি ডিউটি (গার্মেন্টস স্ট্যান্ডার্ড: ১ ঘণ্টা লাঞ্চ বাদে পুরো সময় ওটি)' if mode == 'ot' else '🏢 শুক্রবার জেনারেল ডিউটি (সাধারণ কর্মদিবস, ৫টার পর থেকে ওটি)'
    return jsonify({
        'success': True,
        'date': f_date,
        'duty_mode': mode,
        'message': f'{_iso_to_bn_date(f_date)} তারিখের জন্য {lbl} সেট করা হয়েছে!'
    })


GENERAL_DAY_ONLY_CARDS = {'506'}


def is_single_day_shift_section(section='', card=''):
    """Cartoon (Carton), Head Office, and designated General Staff (e.g. 506) always work Day Shift only."""
    if str(card or '').strip() in GENERAL_DAY_ONLY_CARDS:
        return True
    s = str(section or '').lower().strip()
    return ('cartoon' in s or 'carton' in s or 'head office' in s or 'office' in s)


def is_rotating_shift_section(section='', designation='', card=''):
    """Poly, Jacquard, Crochet sections plus rotating Supervisors & Security Guards alternate weekly Day/Night."""
    if str(card or '').strip() in GENERAL_DAY_ONLY_CARDS:
        return False
    s = str(section or '').lower().strip()
    d = str(designation or '').lower().strip()
    if 'poly' in s or 'jacquard' in s or 'crochet' in s:
        return True
    if 'supervisor' in d or 'security' in d or 'গার্ড' in d or 'সুপারভাইজার' in d:
        return True
    return False


def get_factory_week_saturday(d):
    """Factory work week runs Saturday (offset 0) through Thursday (offset 5), Friday (offset 6) off."""
    return d - timedelta(days=(d.weekday() - 5) % 7)

def detect_weekly_shift(punches, target_date, section='', designation='', card='', _cache=None, _depth=0):
    """
    Detect whether a worker is on 'Day' or 'Night' shift for the Saturday-Thursday week
    containing target_date.
    - Cartoon, Head Office & General Staff (e.g. 506) -> ALWAYS 'Day'.
    - Poly, Crochet, Jacquard, rotating Supervisors & Security Guards -> Weekly rotating Day / Night.
    """
    if is_single_day_shift_section(section, card=card):
        return 'Day'

    week_sat = get_factory_week_saturday(target_date)
    if _cache is not None and week_sat in _cache:
        return _cache[week_sat]

    prev_fri = week_sat - timedelta(days=1)
    week_fri = week_sat + timedelta(days=6)

    by_day = {}
    for p in punches:
        d = p.date()
        if prev_fri <= d <= week_fri:
            if d not in by_day:
                by_day[d] = []
            by_day[d].append(p)

    night_score = 0
    day_score = 0

    # 1. Early morning 01:00 - 05:30 OUT punches on Sun..Fri (definitive Night shift,
    #    UNLESS the previous day was a Day-shift morning arrival without an evening Night-IN -> extreme Day OT)
    for offset in range(1, 7):
        d = week_sat + timedelta(days=offset)
        if any(datetime_time(1, 0) <= p.time() <= datetime_time(5, 30) for p in by_day.get(d, [])):
            prev_pts = by_day.get(d - timedelta(days=1), [])
            prev_had_day_in = any(datetime_time(5, 30) <= p.time() <= datetime_time(11, 0) for p in prev_pts)
            prev_had_night_in = any(p.time() >= datetime_time(18, 30) for p in prev_pts)
            if prev_had_night_in:
                night_score += 20
            elif not prev_had_day_in:
                night_score += 15

    # 2. Friday morning (02:00 - 09:30) OUT punch with NO Friday evening punch = Thursday Night OUT
    fri_pts = by_day.get(week_fri, [])
    if (
        any(datetime_time(2, 0) <= p.time() <= datetime_time(9, 30) for p in fri_pts)
        and not any(p.time() >= datetime_time(17, 0) for p in fri_pts)
    ):
        night_score += 25

    # 3. Saturday start-of-week signal (Night shift IN starts >= 18:30, NOT 17:30 Day-shift exit)
    prev_fri_pts = by_day.get(prev_fri, [])
    # Prev Friday counts as starting a Night shift only if it has an evening punch WITHOUT a morning-start day shift
    prev_fri_started_night = (
        any(p.time() >= datetime_time(18, 30) for p in prev_fri_pts)
        and not any(datetime_time(6, 0) <= p.time() <= datetime_time(10, 0) for p in prev_fri_pts)
    )
    sat_pts = by_day.get(week_sat, [])
    if sat_pts:
        first_t = sat_pts[0].time()
        if first_t >= datetime_time(18, 30):
            night_score += 20
        elif datetime_time(5, 30) <= first_t <= datetime_time(15, 0):
            if not prev_fri_started_night:
                day_score += 14
    else:
        # Absent Saturday -> inspect first day punched in Sun..Thu
        for offset in range(1, 6):
            d = week_sat + timedelta(days=offset)
            pts = by_day.get(d, [])
            if pts:
                if pts[0].time() >= datetime_time(18, 30):
                    night_score += 15
                elif datetime_time(5, 30) <= pts[0].time() <= datetime_time(15, 0):
                    day_score += 10
                break

    # 3b. Regular morning arrivals (07:15 - 10:30) on Sun..Thu with NO prior-evening Night-IN (>= 18:30) = Day shift
    for offset in range(1, 6):
        d = week_sat + timedelta(days=offset)
        pts = by_day.get(d, [])
        if any(datetime_time(7, 15) <= p.time() <= datetime_time(10, 30) for p in pts):
            prev_pts = by_day.get(d - timedelta(days=1), [])
            if not any(p.time() >= datetime_time(18, 30) for p in prev_pts):
                day_score += 8

    # 4. Regular Day-Shift 5 PM afternoon out-punches (03:30 PM - 05:45 PM)
    for offset in range(0, 6):
        d = week_sat + timedelta(days=offset)
        if any(datetime_time(15, 30) <= p.time() <= datetime_time(17, 45) for p in by_day.get(d, [])):
            day_score += 10

    # 5. 12-hour shift (08:00 AM <-> 08:00 PM) tie-breaker:
    #    Night shift workers arrive BEFORE 8:00 PM (19:25-19:59) and exit AT/AFTER 8:00 AM (07:58-08:25).
    #    Day shift workers arrive BEFORE/AT 8:05 AM (07:30-08:05) and exit AT/AFTER 8:00 PM (20:00-20:45).
    for offset in range(0, 6):
        d = week_sat + timedelta(days=offset)
        pts = by_day.get(d, [])
        morn = [p for p in pts if datetime_time(6, 30) <= p.time() <= datetime_time(9, 0)]
        eve = [p for p in pts if datetime_time(19, 25) <= p.time() <= datetime_time(20, 45)]
        if morn and eve:
            m_t = morn[0].time()
            e_t = eve[-1].time()
            if e_t < datetime_time(20, 0) and datetime_time(7, 58) <= m_t <= datetime_time(8, 25):
                night_score += 3
            elif e_t >= datetime_time(20, 0) and m_t <= datetime_time(8, 5):
                day_score += 3

    # Auto-flip weekly shift for Poly, Jacquard, Crochet, Supervisors & Security Guards when no punches exist yet in this week:
    # Last week Day -> This week Night; Last week Night -> This week Day!
    if night_score == 0 and day_score == 0 and _depth == 0 and is_rotating_shift_section(section, designation, card=card):
        prev_sat = week_sat - timedelta(days=7)
        prev_fri_end = week_sat - timedelta(days=1)
        prev_week_has_punches = any((prev_sat - timedelta(days=1)) <= p.date() <= prev_fri_end for p in punches)
        if prev_week_has_punches:
            prev_shift = detect_weekly_shift(punches, prev_sat, section=section, designation=designation, card=card, _cache=_cache, _depth=1)
            result = 'Night' if prev_shift == 'Day' else 'Day'
            if _cache is not None:
                _cache[week_sat] = result
            return result

    result = 'Night' if night_score > day_score else 'Day'
    if _cache is not None:
        _cache[week_sat] = result
    return result

def is_head_office_staff(card='', section='', designation=''):
    """Unified check for Head Office / Office Staff whose office hours start at 09:00 AM (09:00 AM - 06:00 PM)."""
    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1584', '1599', '1697'}
    card_s = str(card or '').strip()
    sec_l = str(section or '').lower().strip()
    desig_l = str(designation or '').lower().strip()
    if 'factory' in sec_l:
        return False
    if card_s in ho_cards:
        return True
    if 'head office' in sec_l or 'office' in sec_l:
        return True
    if 'manager' in desig_l or 'executive' in desig_l:
        return True
    return False


def evaluate_worker_day(card, cur_date, all_punches, section='', designation='', is_ho=False, leave_dates=None, week_cache=None, manual_rec=None):
    """
    Unified daily shift & In/Out/OT evaluator shared by Daily Attendance, Monthly Attendance, and Payroll Sync.
    Priority: manual_attendance override (including Friday Duty) -> weekly rotating Day/Night biometric punches -> HO/Leave/Absent.
    Head Office / Office Staff shift: 09:00 AM - 06:00 PM (grace until 09:15 AM).
    Factory / Production Day shift: 08:00 AM - 05:00 PM (grace until 08:15 AM); Night shift: 08:00 PM - 05:00 AM.
    """
    if leave_dates is None:
        leave_dates = {}
    is_ho = bool(is_ho) or is_head_office_staff(card, section, designation)
    no_ot = is_ho or is_exempt_from_ot(section, designation, card)
    MIN_OUT_GAP_SEC = 1800  # 30 mins minimum gap to ignore accidental gate double-punches
    now_dt = bd_now()
    is_today = (cur_date == now_dt.date())
    is_friday = (cur_date.weekday() == 4)
    next_date = cur_date + timedelta(days=1)

    # 0. MANUAL ATTENDANCE / ABSENT / FRIDAY DUTY OVERRIDE (highest priority)
    if manual_rec:
        m_shift = 'Night' if str(manual_rec.get('shift_type', 'Day')).strip() == 'Night' else 'Day'
        m_status_ov = str(manual_rec.get('status_override') or '').strip().lower()
        m_note = str(manual_rec.get('note') or '').strip()

        if m_status_ov == 'absent':
            return {
                'shift': 'ম্যানুয়াল অনুপস্থিত',
                'shift_type': '-',
                'shift_badge': '❌ ম্যানুয়াল অনুপস্থিত',
                'in_time': '-',
                'out_time': '-',
                'duration': f"ম্যানুয়াল অনুপস্থিত ({m_note})" if m_note else 'ম্যানুয়াল অনুপস্থিত',
                'ot_hours': 0,
                'punch_count': 0,
                'status': 'Absent',
                'status_bn': 'অনুপস্থিত (ম্যানুয়াল)',
                'weekly_shift': m_shift,
                'day_punches': 0,
                'is_manual': True,
                'is_friday_duty': False,
                'friday_duty_mode': '',
                'status_override': 'Absent',
                'manual_in_raw': '',
                'manual_out_raw': '',
                'manual_ot_override': 0,
                'manual_note': m_note
            }

        m_in_raw = str(manual_rec.get('in_time') or '').strip()
        m_out_raw = str(manual_rec.get('out_time') or '').strip()
        m_is_fri = bool(manual_rec.get('is_friday_duty')) or is_friday
        m_ot_ov = manual_rec.get('ot_hours_override')
        m_fri_mode = ''
        if m_is_fri:
            raw_fm = str(manual_rec.get('friday_duty_mode') or '').strip().lower()
            if raw_fm in ('general', 'ot'):
                m_fri_mode = raw_fm
            else:
                m_fri_mode = _get_friday_duty_modes_map().get(cur_date.strftime('%Y-%m-%d'), 'general')

        in_dt = None
        out_dt = None
        for fmt in ('%H:%M', '%H:%M:%S'):
            if m_in_raw and not in_dt:
                try:
                    in_dt = datetime.combine(cur_date, datetime.strptime(m_in_raw, fmt).time())
                except Exception:
                    pass
            if m_out_raw and not out_dt:
                try:
                    t_o = datetime.strptime(m_out_raw, fmt).time()
                    o_date = next_date if (m_shift == 'Night' and in_dt and t_o <= in_dt.time()) else cur_date
                    out_dt = datetime.combine(o_date, t_o)
                except Exception:
                    pass

        in_str = fmt_ampm(in_dt) if in_dt else '—'
        out_str = fmt_ampm(out_dt) if out_dt else '—'
        dur_str = 'ম্যানুয়াল এন্ট্রি'
        ot = 0
        if in_dt and out_dt and out_dt >= in_dt:
            diff_sec = int((out_dt - in_dt).total_seconds())
            dur_str = f"{diff_sec // 3600} ঘণ্টা {(diff_sec % 3600) // 60} মিনিট"
            if m_ot_ov is not None:
                ot = round(float(m_ot_ov), 1)
            elif not no_ot:
                if m_is_fri and m_fri_mode == 'ot':
                    ot = _calc_friday_ot_hours(in_dt, out_dt)
                else:
                    if m_shift == 'Night':
                        shift_end = datetime.combine(next_date, datetime_time(5, 0))
                    else:
                        shift_end = datetime.combine(cur_date, datetime_time(17, 0))
                    if out_dt > shift_end:
                        extra = int((out_dt - shift_end).total_seconds() // 60)
                        ot = calc_ot_hours(extra)
        elif m_ot_ov is not None:
            ot = round(float(m_ot_ov), 1)

        is_late = False
        if not m_is_fri and in_dt:
            if m_shift == 'Night':
                is_late = in_dt.time() > datetime_time(20, 15)
            elif is_ho:
                is_late = in_dt.time() > datetime_time(9, 15)
            else:
                is_late = in_dt.time() > datetime_time(8, 15)

        if m_is_fri:
            if m_fri_mode == 'ot':
                status_bn = 'শুক্রবার ওটি ডিউটি (ম্যানুয়াল)'
                shift_badge = '⚡ শুক্রবার ওটি'
                shift_lbl = 'শুক্রবার ওটি ডিউটি (গার্মেন্টস স্ট্যান্ডার্ড)'
            else:
                status_bn = 'শুক্রবার জেনারেল (ম্যানুয়াল)'
                shift_badge = '🏢 শুক্রবার জেনারেল'
                shift_lbl = 'শুক্রবার জেনারেল ডিউটি (ম্যানুয়াল)'
        elif is_ho and m_shift != 'Night':
            status_bn = 'বিলম্ব (ম্যানুয়াল)' if is_late else 'উপস্থিত (ম্যানুয়াল)'
            shift_badge = '🏢 অফিস (৯টা–৬টা)'
            shift_lbl = 'অফিস শিফট (০৯:০০ AM - ০৬:০০ PM)'
        else:
            status_bn = 'বিলম্ব (ম্যানুয়াল)' if is_late else 'উপস্থিত (ম্যানুয়াল)'
            shift_badge = '🌙 নাইট শিফট' if m_shift == 'Night' else '☀️ ডে শিফট'
            shift_lbl = 'নাইট শিফট (০৮:০০ PM - ০৫:০০ AM)' if m_shift == 'Night' else 'ডে শিফট (০৮:০০ AM - ০৫:০০ PM)'

        if m_note:
            dur_str = f"{dur_str} ({m_note})"

        return {
            'shift': shift_lbl,
            'shift_type': m_shift,
            'shift_badge': shift_badge,
            'in_time': in_str,
            'out_time': out_str,
            'duration': dur_str,
            'ot_hours': ot,
            'punch_count': (1 if in_dt else 0) + (1 if out_dt else 0),
            'status': 'Late' if is_late else 'Present',
            'status_bn': status_bn,
            'weekly_shift': m_shift,
            'day_punches': (1 if in_dt else 0) + (1 if out_dt else 0),
            'is_manual': True,
            'is_friday_duty': m_is_fri,
            'friday_duty_mode': m_fri_mode,
            'status_override': 'Present',
            'manual_in_raw': m_in_raw,
            'manual_out_raw': m_out_raw,
            'manual_ot_override': m_ot_ov,
            'manual_note': m_note
        }

    t_pts = [p for p in all_punches if p.date() == cur_date]
    next_pts = [p for p in all_punches if p.date() == next_date]

    weekly_shift = detect_weekly_shift(all_punches, cur_date, section=section, designation=designation, card=card, _cache=week_cache)

    # Friday (Weekly Off / Friday General Duty / Friday OT Duty):
    # If Thursday had a Night-shift IN (>= 18:30), ignore Friday early-morning OUT punch (<= 10:30 AM)
    # so Thursday night's shift exit isn't double-counted as Friday work.
    if is_friday:
        prev_thu = cur_date - timedelta(days=1)
        prev_thu_night_in = any(p.date() == prev_thu and p.time() >= datetime_time(18, 30) for p in all_punches)
        fri_work_pts = [p for p in t_pts if p.time() > datetime_time(10, 30)] if prev_thu_night_in else list(t_pts)
        if not fri_work_pts:
            return {
                'shift': 'সাপ্তাহিক ছুটি',
                'shift_type': 'Off',
                'shift_badge': '🏖️ ছুটি',
                'in_time': '-',
                'out_time': '-',
                'duration': '-',
                'ot_hours': 0,
                'punch_count': 0,
                'status': 'Weekend',
                'status_bn': 'সাপ্তাহিক ছুটি',
                'weekly_shift': weekly_shift,
                'day_punches': 0
            }

        # Worker punched for Friday duty! Apply Friday General vs Friday OT mode
        fri_mode = _get_friday_duty_modes_map().get(cur_date.strftime('%Y-%m-%d'), 'general')
        in_dt = fri_work_pts[0]
        is_fri_night = (in_dt.time() >= datetime_time(18, 0))
        if is_fri_night:
            next_morn_out = [p for p in next_pts if p.time() <= datetime_time(10, 30)]
            same_night_out = [p for p in fri_work_pts if (p - in_dt).total_seconds() >= MIN_OUT_GAP_SEC]
            out_dt = next_morn_out[-1] if next_morn_out else (same_night_out[-1] if same_night_out else None)
            p_cnt_fri = len(fri_work_pts) + (len(next_morn_out) if next_morn_out else 0)
        else:
            out_cand_fri = [p for p in fri_work_pts if (p - in_dt).total_seconds() >= MIN_OUT_GAP_SEC]
            out_dt = out_cand_fri[-1] if out_cand_fri else None
            p_cnt_fri = len(fri_work_pts)

        ot = 0
        if out_dt and out_dt >= in_dt:
            out_str = fmt_ampm(out_dt)
            diff_sec = int((out_dt - in_dt).total_seconds())
            dur_str = f"{diff_sec // 3600} ঘণ্টা {(diff_sec % 3600) // 60} মিনিট"
            if not no_ot:
                if fri_mode == 'ot':
                    ot = _calc_friday_ot_hours(in_dt, out_dt)
                else:
                    shift_end = datetime.combine(next_date, datetime_time(5, 0)) if is_fri_night else datetime.combine(cur_date, datetime_time(17, 0))
                    if out_dt > shift_end:
                        extra = int((out_dt - shift_end).total_seconds() // 60)
                        ot = calc_ot_hours(extra)
        else:
            out_str = '—'
            dur_str = 'চলমান (আউট পাঞ্চ বাকি)' if is_today else 'আউট পাঞ্চ নেই'

        if fri_mode == 'ot':
            fri_shift_lbl = 'শুক্রবার ওটি ডিউটি (গার্মেন্টস স্ট্যান্ডার্ড)'
            fri_badge = '⚡ শুক্রবার ওটি'
            fri_status_bn = 'শুক্রবার ওটি ডিউটি'
        else:
            fri_shift_lbl = 'শুক্রবার জেনারেল ডিউটি'
            fri_badge = '🏢 শুক্রবার জেনারেল'
            fri_status_bn = 'শুক্রবার জেনারেল ডিউটি'

        return {
            'shift': fri_shift_lbl,
            'shift_type': 'Night' if is_fri_night else 'Day',
            'shift_badge': fri_badge,
            'in_time': fmt_ampm(in_dt),
            'out_time': out_str,
            'duration': dur_str,
            'ot_hours': ot,
            'punch_count': p_cnt_fri,
            'status': 'Present',
            'status_bn': fri_status_bn,
            'weekly_shift': weekly_shift,
            'day_punches': p_cnt_fri,
            'is_friday_duty': True,
            'friday_duty_mode': fri_mode
        }

    # Declared Government / Factory Holiday (checked immediately from factory_holidays table)
    hmap = _get_active_holidays_map()
    if cur_date in hmap:
        hol_info = hmap[cur_date]
        # Ignore previous night-shift's early-morning OUT punch (<= 10:30 AM); only count daytime/evening work punches
        hol_work_pts = [p for p in t_pts if p.time() > datetime_time(10, 30)]
        if not hol_work_pts:
            cat = hol_info.get('category', 'govt')
            h_title = hol_info.get('title_bn') or hol_info.get('title_en') or 'সরকারি/ফ্যাক্টরি ছুটি'
            badge_txt = '🏛️ সরকারি ছুটি' if cat == 'govt' else '🏭 ফ্যাক্টরি ছুটি'
            return {
                'shift': h_title,
                'shift_type': 'Holiday',
                'shift_badge': badge_txt,
                'in_time': '-',
                'out_time': '-',
                'duration': '-',
                'ot_hours': 0,
                'punch_count': 0,
                'status': 'Holiday',
                'status_bn': f'হলিডে ({h_title})',
                'is_holiday': True,
                'holiday_title': h_title,
                'holiday_category': cat,
                'weekly_shift': weekly_shift,
                'day_punches': 0
            }

    if weekly_shift == 'Night':
        # 🌙 NIGHT SHIFT (08:00 PM - 05:00 AM, grace until 08:15 PM)
        # Evening punch on cur_date (18:00 - 23:59) is IN; morning punch on cur_date belongs to previous night's OUT!
        night_in = [p for p in t_pts if datetime_time(18, 0) <= p.time() <= datetime_time(23, 59)]
        next_morning_pts = [p for p in next_pts if p.time() <= datetime_time(10, 30)]

        if night_in:
            in_dt = night_in[0]
            same_night_out = [p for p in t_pts if (p - in_dt).total_seconds() >= MIN_OUT_GAP_SEC]
            is_late = in_dt.time() > datetime_time(20, 15)

            ot = 0
            if next_morning_pts:
                out_dt = next_morning_pts[-1]
                out_str = fmt_ampm(out_dt)
                p_cnt = len(night_in) + len(next_morning_pts)
                diff_sec = max(0, int((out_dt - in_dt).total_seconds()))
                dur_str = f"{diff_sec // 3600} ঘণ্টা {(diff_sec % 3600) // 60} মিনিট"
                if not no_ot:
                    shift_end = datetime.combine(next_date, datetime_time(5, 0))
                    if out_dt > shift_end:
                        extra = int((out_dt - shift_end).total_seconds() // 60)
                        ot = calc_ot_hours(extra)
            elif same_night_out:
                out_dt = same_night_out[-1]
                out_str = fmt_ampm(out_dt)
                p_cnt = len(night_in)
                diff_sec = max(0, int((out_dt - in_dt).total_seconds()))
                dur_str = f"{diff_sec // 3600} ঘণ্টা {(diff_sec % 3600) // 60} মিনিট"
            else:
                out_str = '—'
                p_cnt = len(night_in)
                dur_str = 'নাইট শিফট চলমান' if is_today else 'আউট পাঞ্চ নেই'

            return {
                'shift': 'নাইট শিফট (০৮:০০ PM - ০৫:০০ AM)',
                'shift_type': 'Night',
                'shift_badge': '🌙 নাইট শিফট',
                'in_time': fmt_ampm(in_dt),
                'out_time': out_str,
                'duration': dur_str,
                'ot_hours': ot,
                'punch_count': p_cnt,
                'status': 'Late' if is_late else 'Present',
                'status_bn': 'বিলম্ব (Late)' if is_late else 'উপস্থিত (Present)',
                'weekly_shift': 'Night',
                'day_punches': p_cnt
            }

        # Missed evening In-punch on Night Shift, but punched Out next morning (01:00 - 10:30 AM)
        if next_morning_pts and not is_today:
            out_dt = next_morning_pts[-1]
            return {
                'shift': 'নাইট শিফট (০৮:০০ PM - ০৫:০০ AM)',
                'shift_type': 'Night',
                'shift_badge': '🌙 নাইট শিফট',
                'in_time': '—',
                'out_time': fmt_ampm(out_dt),
                'duration': 'ইন পাঞ্চ নেই',
                'ot_hours': 0,
                'punch_count': len(next_morning_pts),
                'status': 'Present',
                'status_bn': 'উপস্থিত (ইন মিসিং)',
                'weekly_shift': 'Night',
                'day_punches': len(next_morning_pts)
            }

        # Today before 08:15 PM (8:00 PM Night Shift start + 15-min grace):
        # Show Night Shift waiting symbol (NEVER Absent before 8:15 PM!); after 8:15 PM without punch -> Absent!
        if is_today and now_dt.time() < datetime_time(20, 15) and (cur_date not in leave_dates):
            return {
                'shift': 'নাইট শিফট (০৮:০০ PM - ০৫:০০ AM)',
                'shift_type': 'Night',
                'shift_badge': '🌙 নাইট শিফট',
                'in_time': '—',
                'out_time': '—',
                'duration': 'রাত ৮:০০ PM এ শুরু',
                'ot_hours': 0,
                'punch_count': 0,
                'status': 'NightPending',
                'status_bn': 'নাইট শিফট (রাত ৮টায়)',
                'weekly_shift': 'Night',
                'day_punches': 0
            }

    else:
        # ☀️ DAY SHIFT (Factory: 08:00 AM - 05:00 PM, grace 08:15 AM | Head Office: 09:00 AM - 06:00 PM, grace 09:15 AM)
        day_in = [p for p in t_pts if datetime_time(5, 0) <= p.time() <= datetime_time(15, 0)]
        late_out_only = [p for p in t_pts if p.time() > datetime_time(15, 0)]
        day_shift_lbl = 'অফিস শিফট (০৯:০০ AM - ০৬:০০ PM)' if is_ho else 'ডে শিফট (০৮:০০ AM - ০৫:০০ PM)'
        day_shift_badge = '🏢 অফিস (৯টা–৬টা)' if is_ho else '☀️ ডে শিফট'
        day_late_cutoff = datetime_time(9, 15) if is_ho else datetime_time(8, 15)

        if day_in:
            in_dt = day_in[0]
            out_cand = [p for p in t_pts if (p - in_dt).total_seconds() >= MIN_OUT_GAP_SEC]
            is_late = in_dt.time() > day_late_cutoff

            ot = 0
            if out_cand:
                out_dt = out_cand[-1]
                out_str = fmt_ampm(out_dt)
                diff_sec = max(0, int((out_dt - in_dt).total_seconds()))
                dur_str = f"{diff_sec // 3600} ঘণ্টা {(diff_sec % 3600) // 60} মিনিট"
                if not no_ot:
                    shift_end = datetime.combine(cur_date, datetime_time(17, 0))
                    if out_dt > shift_end:
                        extra = int((out_dt - shift_end).total_seconds() // 60)
                        ot = calc_ot_hours(extra)
            else:
                out_str = '—'
                dur_str = 'অফিস চলমান' if (is_ho and is_today) else ('চলমান (আউট পাঞ্চ বাকি)' if is_today else 'আউট পাঞ্চ নেই')

            return {
                'shift': day_shift_lbl,
                'shift_type': 'Day',
                'shift_badge': day_shift_badge,
                'in_time': fmt_ampm(in_dt),
                'out_time': out_str,
                'duration': dur_str,
                'ot_hours': ot,
                'punch_count': len(t_pts),
                'status': 'Late' if is_late else 'Present',
                'status_bn': 'বিলম্ব (Late)' if is_late else 'উপস্থিত (Present)',
                'weekly_shift': 'Day',
                'day_punches': len(t_pts)
            }

        if late_out_only:
            # Day-shift worker missed morning In punch, only punched Out in afternoon/evening
            out_dt = late_out_only[-1]
            return {
                'shift': day_shift_lbl,
                'shift_type': 'Day',
                'shift_badge': day_shift_badge,
                'in_time': '—',
                'out_time': fmt_ampm(out_dt),
                'duration': 'ইন পাঞ্চ নেই',
                'ot_hours': 0,
                'punch_count': len(t_pts),
                'status': 'Present',
                'status_bn': 'উপস্থিত (ইন মিসিং)',
                'weekly_shift': 'Day',
                'day_punches': len(t_pts)
            }

    # Future date (hasn't happened yet) -> never mark Head Office Present or workers Absent
    if cur_date > now_dt.date():
        return {
            'shift': 'ভবিষ্যৎ তারিখ',
            'shift_type': '-',
            'shift_badge': '📅 ভবিষ্যৎ',
            'in_time': '—',
            'out_time': '—',
            'duration': 'ভবিষ্যৎ তারিখ',
            'ot_hours': 0,
            'punch_count': 0,
            'status': 'Future',
            'status_bn': 'ভবিষ্যৎ তারিখ',
            'weekly_shift': weekly_shift,
            'day_punches': 0
        }

    # No matching punch -> Leave takes priority over Head Office default / Absent
    if cur_date in leave_dates:
        l_type = leave_dates[cur_date]
        return {
            'shift': f'ছুটি ({l_type})',
            'shift_type': 'Leave',
            'shift_badge': f'📝 ছুটি ({l_type})',
            'in_time': '-',
            'out_time': '-',
            'duration': '-',
            'ot_hours': 0,
            'punch_count': 0,
            'status': 'Leave',
            'status_bn': f'ছুটি ({l_type})',
            'weekly_shift': weekly_shift,
            'day_punches': 0
        }

    # No biometric punch, no manual entry, no approved leave -> strictly Absent for everyone
    # (No automatic punch-free attendance for Head Office or Factory Staff)
    abs_shift_lbl = 'অফিস শিফট (০৯:০০ AM - ০৬:০০ PM)' if is_ho else ('নাইট শিফট (০৮:০০ PM - ০৫:০০ AM)' if weekly_shift == 'Night' else '-')
    abs_shift_type = 'Night' if (not is_ho and weekly_shift == 'Night') else '-'
    abs_shift_badge = '🌙 নাইট শিফট' if abs_shift_type == 'Night' else '-'
    return {
        'shift': abs_shift_lbl,
        'shift_type': abs_shift_type,
        'shift_badge': abs_shift_badge,
        'in_time': '-',
        'out_time': '-',
        'duration': '-',
        'ot_hours': 0,
        'punch_count': 0,
        'status': 'Absent',
        'status_bn': 'অনুপস্থিত (Absent)',
        'weekly_shift': weekly_shift,
        'day_punches': 0
    }

def is_exempt_from_ot(section='', designation='', card_no=''):
    sec_lower = str(section or '').lower().strip()
    desig_lower = str(designation or '').lower().strip()
    card_str = str(card_no or '').strip()
    
    if 'factory staff' in sec_lower or 'head office' in sec_lower or 'office' in sec_lower:
        return True
    
    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}
    if card_str in ho_cards:
        return True
        
    if any(role in desig_lower for role in ['manager', 'executive', 'officer', 'incharge', 'supervisor', 'apm', 'director']):
        return True
        
    return False


@app.route('/api/daily-attendance', methods=['GET'])
def get_daily_attendance():
    date_str = request.args.get('date', '').strip()

    # 1. Sync live punches from ZKTeco device (automatically persists to biometric_punches)
    device_punches, device_dates, device_online = sync_punches_from_device(force=False)
    device_ip, device_port = get_zk_device_config()
    total_saved_punches, latest_saved_punch, total_saved_days = get_biometric_db_stats()

    # 2. Get dates from permanent biometric_punches + manual_attendance in personal_files.db
    bio_dates = []
    try:
        b_conn = get_db()
        bc = b_conn.cursor()
        bc.execute("""
            SELECT DISTINCT dt FROM (
                SELECT punch_date AS dt FROM biometric_punches
                UNION
                SELECT att_date AS dt FROM manual_attendance
            )
            ORDER BY dt DESC
            LIMIT 180
        """)
        bio_dates = [r[0] for r in bc.fetchall() if r[0]]
        b_conn.close()
    except Exception as e:
        print("Error fetching available dates from biometric_punches:", e)

    # 2b. Optional fallback: local ZKTimeNet.db if installed on host
    zk_db_exists = os.path.exists(ZK_DB_PATH)
    db_dates = []
    if zk_db_exists:
        try:
            zk_conn = sqlite3.connect(ZK_DB_PATH)
            zc = zk_conn.cursor()
            zc.execute("""
                SELECT substr(punch_time, 1, 10) as dt, count(*)
                FROM att_punches
                GROUP BY dt
                ORDER BY dt DESC
                LIMIT 60
            """)
            db_dates = [r[0] for r in zc.fetchall() if r[0]]
            zk_conn.close()
        except Exception as e:
            print("Error fetching available dates from DB:", e)

    # Merge available dates
    combined_dates = sorted(list(set(bio_dates) | set(device_dates) | set(db_dates)), reverse=True)

    today_str = bd_now().strftime('%Y-%m-%d')
    latest_db_date = combined_dates[0] if combined_dates else today_str

    if not date_str:
        # Default to today if today has punches, else default to latest date with punches
        date_str = today_str if today_str in combined_dates else latest_db_date

    t_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    next_date = t_date + timedelta(days=1)
    prev_date = t_date - timedelta(days=1)

    # 3. Fetch DB employees
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees
        ORDER BY CAST(emp_id_en AS INTEGER) ASC
    """)
    db_emps = cursor.fetchall()
    conn.close()

    emp_leave_map = {}
    for r in db_emps:
        card_k = str(r[0]).strip()
        emp_leave_map[card_k] = get_employee_leave_dates(r[8], r[9], r[10], r[11], r[12])

    # 4. Collect all punches for each card across LAST week + THIS week (week_sat - 8 days .. week_sat + 6 days)
    #    so Poly/Jacquard/Crochet weekly Day/Night auto-flip has full last-week context even on Saturday morning!
    week_sat = get_factory_week_saturday(t_date)
    range_start = min(prev_date, week_sat - timedelta(days=8))
    range_end = max(next_date, week_sat + timedelta(days=6))
    emp_punches_dt = {}

    # A) From permanent biometric_punches in personal_files.db
    try:
        b_conn = get_db()
        bc = b_conn.cursor()
        bc.execute("""
            SELECT emp_pin, punch_time
            FROM biometric_punches
            WHERE punch_date >= ? AND punch_date <= ?
            ORDER BY punch_time ASC
        """, (range_start.strftime('%Y-%m-%d'), range_end.strftime('%Y-%m-%d')))
        for pin, ptime in bc.fetchall():
            p_key = str(pin).strip()
            if p_key not in emp_punches_dt:
                emp_punches_dt[p_key] = set()
            try:
                emp_punches_dt[p_key].add(datetime.strptime(ptime, '%Y-%m-%d %H:%M:%S'))
            except Exception:
                pass
        b_conn.close()
    except Exception as e:
        print("Error reading biometric_punches for date range:", e)

    # B) From live device cache
    cur_d = range_start
    while cur_d <= range_end:
        d_k = cur_d.strftime('%Y-%m-%d')
        if d_k in device_punches:
            for pin, ptimes in device_punches[d_k].items():
                if pin not in emp_punches_dt:
                    emp_punches_dt[pin] = set()
                for pt in ptimes:
                    try:
                        emp_punches_dt[pin].add(datetime.strptime(pt, '%Y-%m-%d %H:%M:%S'))
                    except Exception:
                        pass
        cur_d += timedelta(days=1)

    # C) Optional fallback from local ZKTimeNet.db
    if zk_db_exists:
        try:
            zk_conn = sqlite3.connect(ZK_DB_PATH)
            zc = zk_conn.cursor()
            zc.execute("""
                SELECT e.emp_pin, p.punch_time
                FROM att_punches p
                JOIN hr_employee e ON p.employee_id = e.id
                WHERE p.punch_time >= ? AND p.punch_time <= ?
                ORDER BY p.punch_time ASC
            """, (f"{range_start.strftime('%Y-%m-%d')} 00:00:00", f"{range_end.strftime('%Y-%m-%d')} 23:59:59"))
            for pin, ptime in zc.fetchall():
                p_key = str(pin).strip()
                if p_key not in emp_punches_dt:
                    emp_punches_dt[p_key] = set()
                try:
                    emp_punches_dt[p_key].add(datetime.strptime(ptime, '%Y-%m-%d %H:%M:%S'))
                except Exception:
                    pass
            zk_conn.close()
        except Exception as e:
            print("Error reading punches for date range:", e)

    # Sort punches for each employee
    for p_key in emp_punches_dt:
        emp_punches_dt[p_key] = sorted(list(emp_punches_dt[p_key]))

    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}

    records = []
    day_shift_cnt = 0
    night_shift_cnt = 0
    present_cnt = 0
    late_cnt = 0
    leave_cnt = 0
    absent_cnt = 0
    total_ot_hours = 0
    total_punches_day = 0

    # 4b. Fetch manual attendance / Friday duty overrides for date_str
    manual_by_emp = {}
    try:
        m_conn = get_db()
        mc = m_conn.cursor()
        for mr in mc.execute("SELECT * FROM manual_attendance WHERE att_date = ?", (date_str,)).fetchall():
            manual_by_emp[str(mr['emp_id']).strip()] = dict(mr)
        m_conn.close()
    except Exception as e:
        print("Error reading manual_attendance:", e)

    holiday_cnt = 0
    for row in db_emps:
        card = str(row[0]).strip()
        name = row[1] or row[2] or f"Employee {card}"
        desig = row[3] or row[4] or 'Worker'
        sec = row[5] or 'Production'

        pts = emp_punches_dt.get(card, [])
        is_ho = card in ho_cards or 'manager' in desig.lower() or 'executive' in desig.lower()
        res = evaluate_worker_day(
            card=card,
            cur_date=t_date,
            all_punches=pts,
            section=sec,
            designation=desig,
            is_ho=is_ho,
            leave_dates=emp_leave_map.get(card, {}),
            manual_rec=manual_by_emp.get(card)
        )

        total_punches_day += res['day_punches']
        total_ot_hours += res['ot_hours']
        if res['status'] in ('Present', 'Late'):
            present_cnt += 1
            if res['shift_type'] == 'Day':
                day_shift_cnt += 1
            elif res['shift_type'] == 'Night':
                night_shift_cnt += 1
            if res['status'] == 'Late':
                late_cnt += 1
        elif res['status'] == 'NightPending':
            night_shift_cnt += 1
        elif res['status'] == 'Holiday':
            holiday_cnt += 1
        elif res['status'] == 'Leave':
            leave_cnt += 1
        elif res['status'] == 'Absent':
            absent_cnt += 1

        records.append({
            'card_no': card,
            'name': name,
            'designation': desig,
            'section': sec,
            'shift': res['shift'],
            'shift_type': res['shift_type'],
            'shift_badge': res['shift_badge'],
            'in_time': res['in_time'],
            'out_time': res['out_time'],
            'duration': res['duration'],
            'ot_hours': res['ot_hours'],
            'punch_count': res['punch_count'],
            'status': res['status'],
            'status_bn': res['status_bn'],
            'is_manual': bool(res.get('is_manual', False)),
            'is_friday_duty': bool(res.get('is_friday_duty', False)),
            'friday_duty_mode': res.get('friday_duty_mode', ''),
            'status_override': res.get('status_override', ''),
            'manual_in_raw': res.get('manual_in_raw', ''),
            'manual_out_raw': res.get('manual_out_raw', ''),
            'manual_ot_override': res.get('manual_ot_override'),
            'manual_note': res.get('manual_note', '')
        })

    day_hol_info = _get_active_holidays_map().get(t_date)
    is_friday_day = (t_date.weekday() == 4)
    day_fri_mode = _get_friday_duty_modes_map().get(date_str, 'general') if is_friday_day else ''
    return jsonify({
        'success': True,
        'date': date_str,
        'today_date': today_str,
        'is_friday': is_friday_day,
        'friday_duty_mode': day_fri_mode,
        'is_holiday': bool(day_hol_info),
        'holiday_title': (day_hol_info.get('title_bn') if day_hol_info else ''),
        'holiday_category': (day_hol_info.get('category') if day_hol_info else ''),
        'device_online': device_online,
        'device_ip': device_ip,
        'device_port': device_port,
        'auto_sync_enabled': device_att_cache.get('auto_sync_enabled', True),
        'last_auto_check': device_att_cache.get('last_auto_check'),
        'last_success_time': device_att_cache.get('last_success_time'),
        'pending_transfer_ids': _get_pending_transfer_ids(),
        'last_device_error': device_att_cache.get('last_error', ''),
        'total_saved_punches': total_saved_punches,
        'total_saved_days': total_saved_days,
        'latest_punch': fmt_dt_ampm(latest_saved_punch or device_att_cache.get('latest_punch')),
        'latest_available_date': latest_db_date,
        'available_dates': combined_dates,
        'summary': {
            'total_workers': len(db_emps),
            'present_count': present_cnt,
            'day_shift_count': day_shift_cnt,
            'night_shift_count': night_shift_cnt,
            'late_count': late_cnt,
            'leave_count': leave_cnt,
            'holiday_count': holiday_cnt,
            'absent_count': absent_cnt,
            'total_ot_hours': total_ot_hours,
            'total_punches': total_punches_day
        },
        'records': records
    })


# ---------------------------------------------------------------------
# MONTHLY ATTENDANCE MATRIX & PAYROLL SYNC APIS
# ---------------------------------------------------------------------

def parse_month_param(m_str):
    if not m_str:
        now = datetime.now()
        return now.year, now.month, now.strftime('%B %Y'), now.strftime('%Y-%m')
    m_str = m_str.strip()
    try:
        dt = datetime.strptime(m_str, '%B %Y')
        return dt.year, dt.month, dt.strftime('%B %Y'), dt.strftime('%Y-%m')
    except Exception:
        pass
    try:
        dt = datetime.strptime(m_str, '%Y-%m')
        return dt.year, dt.month, dt.strftime('%B %Y'), dt.strftime('%Y-%m')
    except Exception:
        pass
    now = datetime.now()
    return now.year, now.month, now.strftime('%B %Y'), now.strftime('%Y-%m')

def get_month_punches_all(year, month):
    """
    Collects punches for the entire month PLUS +-7 days padding around month boundaries
    so weekly Day/Night shift detection has full Saturday-Friday context on the 1st and last weeks.
    Returns: dict of card_no -> list of datetime
    """
    _, num_days = calendar.monthrange(year, month)
    start_dt = datetime(year, month, 1, 0, 0, 0) - timedelta(days=14)
    end_dt = datetime(year, month, num_days, 23, 59, 59) + timedelta(days=7)
    
    start_str = start_dt.strftime('%Y-%m-%d %H:%M:%S')
    end_str = end_dt.strftime('%Y-%m-%d %H:%M:%S')
    
    card_punches = {}
    
    # 1. Sync live device (persists new punches into biometric_punches) & read cache
    sync_punches_from_device(force=False)
    for d_k, d_map in device_att_cache.get('punches_by_date', {}).items():
        for pin, pts in d_map.items():
            pin_k = str(pin).strip()
            if pin_k not in card_punches:
                card_punches[pin_k] = set()
            for pt in pts:
                try:
                    p_dt = datetime.strptime(pt, '%Y-%m-%d %H:%M:%S')
                    if start_dt <= p_dt <= end_dt:
                        card_punches[pin_k].add(p_dt)
                except Exception:
                    pass

    # 2. From permanent biometric_punches in personal_files.db
    try:
        b_conn = get_db()
        bc = b_conn.cursor()
        bc.execute("""
            SELECT emp_pin, punch_time
            FROM biometric_punches
            WHERE punch_time >= ? AND punch_time <= ?
            ORDER BY punch_time ASC
        """, (start_str, end_str))
        for pin, ptime in bc.fetchall():
            pin_k = str(pin).strip()
            if pin_k not in card_punches:
                card_punches[pin_k] = set()
            try:
                card_punches[pin_k].add(datetime.strptime(ptime, '%Y-%m-%d %H:%M:%S'))
            except Exception:
                pass
        b_conn.close()
    except Exception as e:
        print("Error fetching month punches from biometric_punches:", e)

    # 3. Optional fallback from ZKTimeNet.db
    if os.path.exists(ZK_DB_PATH):
        try:
            zk_conn = sqlite3.connect(ZK_DB_PATH)
            zc = zk_conn.cursor()
            zc.execute("""
                SELECT e.emp_pin, p.punch_time
                FROM att_punches p
                JOIN hr_employee e ON p.employee_id = e.id
                WHERE p.punch_time >= ? AND p.punch_time <= ?
                ORDER BY p.punch_time ASC
            """, (start_str, end_str))
            for pin, ptime in zc.fetchall():
                pin_k = str(pin).strip()
                if pin_k not in card_punches:
                    card_punches[pin_k] = set()
                try:
                    card_punches[pin_k].add(datetime.strptime(ptime, '%Y-%m-%d %H:%M:%S'))
                except Exception:
                    pass
            zk_conn.close()
        except Exception as e:
            print("Error fetching month punches from ZK DB:", e)
            
    for k in card_punches:
        card_punches[k] = sorted(list(card_punches[k]))
        
    return card_punches, num_days

def get_month_manual_attendance_map(year, month):
    """Returns dict of emp_id -> { 'YYYY-MM-DD': manual_row_dict } for the given month."""
    _, num_days = calendar.monthrange(year, month)
    start_d = f"{year:04d}-{month:02d}-01"
    end_d = f"{year:04d}-{month:02d}-{num_days:02d}"
    result = {}
    try:
        conn = get_db()
        cur = conn.cursor()
        for r in cur.execute("SELECT * FROM manual_attendance WHERE att_date >= ? AND att_date <= ?", (start_d, end_d)).fetchall():
            eid = str(r['emp_id']).strip()
            if eid not in result:
                result[eid] = {}
            result[eid][r['att_date']] = dict(r)
        conn.close()
    except Exception as e:
        print("Error fetching monthly manual_attendance:", e)
    return result

def calc_single_worker_month(card_no, year, month, punches, is_ho=False, leave_dates=None, section='', designation='', manual_map=None):
    if leave_dates is None:
        leave_dates = {}
    if manual_map is None:
        manual_map = {}
    _, num_days = calendar.monthrange(year, month)
    weekday_bn = ['সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার', 'রবিবার']
    week_cache = {}
    
    day_logs = []
    p_cnt = 0
    late_cnt = 0
    hol_cnt = 0
    leave_cnt = 0
    abs_cnt = 0
    day_shift_cnt = 0
    night_shift_cnt = 0
    total_ot = 0
    
    for day in range(1, num_days + 1):
        cur_date = datetime(year, month, day).date()
        is_friday = (cur_date.weekday() == 4)
        w_day_name = weekday_bn[cur_date.weekday()]
        cur_d_str = cur_date.strftime('%Y-%m-%d')

        res = evaluate_worker_day(
            card=card_no,
            cur_date=cur_date,
            all_punches=punches,
            section=section,
            designation=designation,
            is_ho=is_ho,
            leave_dates=leave_dates,
            week_cache=week_cache,
            manual_rec=manual_map.get(cur_d_str)
        )

        st = res['status']
        if st in ('Present', 'Late'):
            p_cnt += 1
            if res['shift_type'] == 'Day':
                day_shift_cnt += 1
            elif res['shift_type'] == 'Night':
                night_shift_cnt += 1
            if st == 'Late':
                late_cnt += 1
        elif st in ('Weekend', 'Holiday'):
            hol_cnt += 1
        elif st == 'Leave':
            leave_cnt += 1
        elif st == 'Absent':
            abs_cnt += 1
        # Note: NightPending (today before 8 PM) is not counted as Absent!

        total_ot += res['ot_hours']
        day_logs.append({
            'day': day,
            'date': cur_date.strftime('%Y-%m-%d'),
            'weekday': w_day_name,
            'is_friday': is_friday,
            'is_holiday': bool(res.get('is_holiday', False)),
            'holiday_title': res.get('holiday_title', ''),
            'shift': res['shift'],
            'shift_type': res['shift_type'],
            'shift_badge': res['shift_badge'],
            'in_time': res['in_time'],
            'out_time': res['out_time'],
            'duration': res['duration'],
            'ot_hours': res['ot_hours'],
            'punch_count': res['punch_count'],
            'status': st,
            'status_bn': res['status_bn']
        })
                
    return {
        'num_days': num_days,
        'present_days': p_cnt,
        'late_days': late_cnt,
        'holiday_days': hol_cnt,
        'leave_days': leave_cnt,
        'absent_days': abs_cnt,
        'day_shifts': day_shift_cnt,
        'night_shifts': night_shift_cnt,
        'total_ot_hours': total_ot,
        'day_logs': day_logs
    }

@app.route('/api/monthly-attendance', methods=['GET'])
def get_monthly_attendance():
    month_arg = request.args.get('month', '').strip()
    emp_id_arg = request.args.get('emp_id', '').strip()
    
    year, month, month_str, ym_str = parse_month_param(month_arg)
    
    # Available months list (from permanent biometric_punches + optional ZKTimeNet.db + current month)
    avail_months = []
    ym_set = set()
    try:
        b_conn = get_db()
        bc = b_conn.cursor()
        bc.execute("SELECT DISTINCT substr(punch_date, 1, 7) FROM biometric_punches ORDER BY punch_date DESC LIMIT 24")
        for r in bc.fetchall():
            if r[0]:
                ym_set.add(r[0])
        b_conn.close()
    except Exception:
        pass
    if os.path.exists(ZK_DB_PATH):
        try:
            zk_conn = sqlite3.connect(ZK_DB_PATH)
            zc = zk_conn.cursor()
            zc.execute("SELECT DISTINCT substr(punch_time, 1, 7) FROM att_punches ORDER BY punch_time DESC LIMIT 12")
            for r in zc.fetchall():
                if r[0]:
                    ym_set.add(r[0])
            zk_conn.close()
        except Exception:
            pass
    ym_set.add(datetime.now().strftime('%Y-%m'))
    for ym_val in sorted(ym_set, reverse=True):
        try:
            p_dt = datetime.strptime(ym_val, '%Y-%m')
            m_formatted = p_dt.strftime('%B %Y')
            if m_formatted not in avail_months:
                avail_months.append(m_formatted)
        except Exception:
            pass
    if 'November 2026' not in avail_months:
        avail_months.append('November 2026')
    if 'October 2026' not in avail_months:
        avail_months.append('October 2026')
        
    card_punches, num_days = get_month_punches_all(year, month)
    month_manual_map = get_month_manual_attendance_map(year, month)
    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}
    
    conn = get_db()
    cursor = conn.cursor()
    
    if emp_id_arg:
        cursor.execute("""
            SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary, worker_photo,
                   leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
            FROM employees WHERE emp_id_en = ? OR emp_id_bn = ?
        """, (emp_id_arg, emp_id_arg))
        row = cursor.fetchone()
        conn.close()
        if not row:
            return jsonify({'success': False, 'error': 'কর্মী পাওয়া যায়নি'}), 404
        
        card = str(row[0]).strip()
        name = row[1] or row[2] or f"Employee {card}"
        desig = row[3] or row[4] or 'Worker'
        sec = row[5] or 'Production'
        gross = float(row[7]) if row[7] else 12500.0
        photo = row[8] or ''
        
        is_ho = card in ho_cards or 'manager' in desig.lower() or 'executive' in desig.lower()
        w_pts = card_punches.get(card, [])
        ld = get_employee_leave_dates(row[9], row[10], row[11], row[12], row[13])
        stats = calc_single_worker_month(card, year, month, w_pts, is_ho=is_ho, leave_dates=ld, section=sec, designation=desig, manual_map=month_manual_map.get(card, {}))
        basic_val = round((gross - 2450.0) / 1.5, 2)
        if is_exempt_from_ot(sec, desig, card):
            stats['ot_rate'] = 0.0
            stats['ot_amount'] = 0.0
            stats['is_ot_exempt'] = True
        else:
            stats['ot_rate'] = round(basic_val / 104.0, 2)
            stats['ot_amount'] = round(float(stats['total_ot_hours']) * stats['ot_rate'], 2)
            stats['is_ot_exempt'] = False
        
        return jsonify({
            'success': True,
            'month': month_str,
            'ym': ym_str,
            'year': year,
            'month_num': month,
            'num_days': num_days,
            'available_months': avail_months,
            'employee': {
                'card_no': card,
                'name': name,
                'designation': desig,
                'section': sec,
                'gross': gross,
                'photo': photo
            },
            'stats': stats,
            'day_logs': stats['day_logs']
        })
        
    cursor.execute("""
        SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees ORDER BY CAST(emp_id_en AS INTEGER) ASC
    """)
    db_emps = cursor.fetchall()
    conn.close()
    
    records = []
    tot_p_days = 0
    tot_a_days = 0
    tot_h_days = 0
    tot_l_days = 0
    tot_ot = 0
    
    for row in db_emps:
        card = str(row[0]).strip()
        name = row[1] or row[2] or f"Employee {card}"
        desig = row[3] or row[4] or 'Worker'
        sec = row[5] or 'Production'
        
        is_ho = card in ho_cards or 'manager' in desig.lower() or 'executive' in desig.lower()
        w_pts = card_punches.get(card, [])
        ld = get_employee_leave_dates(row[8], row[9], row[10], row[11], row[12])
        st = calc_single_worker_month(card, year, month, w_pts, is_ho=is_ho, leave_dates=ld, section=sec, designation=desig, manual_map=month_manual_map.get(card, {}))
        
        tot_p_days += st['present_days']
        tot_a_days += st['absent_days']
        tot_h_days += st['holiday_days']
        tot_l_days += st['leave_days']
        tot_ot += st['total_ot_hours']
        
        records.append({
            'card_no': card,
            'name': name,
            'designation': desig,
            'section': sec,
            'num_days': st['num_days'],
            'present_days': st['present_days'],
            'late_days': st['late_days'],
            'holiday_days': st['holiday_days'],
            'leave_days': st['leave_days'],
            'absent_days': st['absent_days'],
            'day_shifts': st['day_shifts'],
            'night_shifts': st['night_shifts'],
            'ot_hours': st['total_ot_hours']
        })
        
    return jsonify({
        'success': True,
        'month': month_str,
        'ym': ym_str,
        'year': year,
        'month_num': month,
        'num_days': num_days,
        'available_months': avail_months,
        'summary': {
            'total_workers': len(db_emps),
            'total_present_days': tot_p_days,
            'total_absent_days': tot_a_days,
            'total_holiday_days': tot_h_days,
            'total_leave_days': tot_l_days,
            'total_ot_hours': tot_ot
        },
        'records': records
    })

@app.route('/api/payroll/sync-from-attendance', methods=['POST'])
def sync_payroll_from_attendance():
    data = request.json or {}
    month_arg = data.get('month') or request.args.get('month', '')
    emp_id_arg = data.get('emp_id') or request.args.get('emp_id', '')
    
    year, month, month_str, ym_str = parse_month_param(month_arg)
    card_punches, num_days = get_month_punches_all(year, month)
    month_manual_map = get_month_manual_attendance_map(year, month)
    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}
    
    conn = get_db()
    cursor = conn.cursor()
    
    if emp_id_arg:
        cursor.execute("""
            SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary,
                   leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
            FROM employees WHERE emp_id_en = ? OR emp_id_bn = ?
        """, (emp_id_arg, emp_id_arg))
        row = cursor.fetchone()
        if not row:
            conn.close()
            return jsonify({'success': False, 'error': 'Employee not found'}), 404
        target_emps = [row]
    else:
        cursor.execute("""
            SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary,
                   leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
            FROM employees ORDER BY CAST(emp_id_en AS INTEGER) ASC
        """)
        target_emps = cursor.fetchall()
        
    updated_records = []
    
    for row in target_emps:
        card = str(row[0]).strip()
        name = row[1] or row[2] or f"Employee {card}"
        desig = row[3] or row[4] or 'Worker'
        sec = row[5] or 'Production'
        grade = str(row[6] or '4')
        gross = float(row[7]) if row[7] else 12500.0
        
        is_ho = card in ho_cards or 'manager' in desig.lower() or 'executive' in desig.lower()
        w_pts = card_punches.get(card, [])
        ld = get_employee_leave_dates(row[8], row[9], row[10], row[11], row[12])
        st = calc_single_worker_month(card, year, month, w_pts, is_ho=is_ho, leave_dates=ld, section=sec, designation=desig, manual_map=month_manual_map.get(card, {}))
        
        # Calculate salary under Bangladesh Labour Act 2006 & Gazette 2023
        medical = 750.0
        ta = 450.0
        fa = 1250.0
        basic = round((gross - 2450.0) / 1.5, 2)
        house_rent = round(basic * 0.5, 2)
        
        p_cnt = st['present_days']
        a_cnt = st['absent_days']
        h_cnt = st['holiday_days']
        l_cnt = st['leave_days']
        if is_exempt_from_ot(sec, desig, card):
            ot_hours = 0.0
            ot_rate = 0.0
            ot_amount = 0.0
        else:
            ot_hours = round(st['total_ot_hours'], 1)
            ot_rate = round(basic / 104.0, 2)
            ot_amount = round(ot_hours * ot_rate, 2)
        
        payable_days = p_cnt + h_cnt + l_cnt
        absent_deduction = round((basic / max(num_days, 28)) * a_cnt, 2)
        net_salary = round(gross - absent_deduction, 2)
        total_payable = round(net_salary + ot_amount, 2)
        
        # Check existing in payroll_records
        cursor.execute("SELECT id FROM payroll_records WHERE month_str = ? AND emp_id = ?", (month_str, card))
        exist = cursor.fetchone()
        if exist:
            rec_id = exist[0]
            cursor.execute("""
                UPDATE payroll_records SET
                    name = ?, designation = ?, section = ?, grade = ?,
                    gross = ?, basic = ?, house_rent = ?,
                    present_days = ?, absent_days = ?, holiday_days = ?, leave_days = ?,
                    payable_days = ?, absent_deduction = ?, ot_hours = ?, ot_rate = ?,
                    ot_amount = ?, net_salary = ?
                WHERE id = ?
            """, (name, desig, sec, grade, gross, basic, house_rent, p_cnt, a_cnt, h_cnt, l_cnt, payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary, rec_id))
        else:
            cursor.execute("""
                INSERT INTO payroll_records (
                    month_str, emp_id, name, designation, section, grade, basic, house_rent,
                    medical, ta, fa, gross, present_days, absent_days, holiday_days, leave_days,
                    payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (month_str, card, name, desig, sec, grade, basic, house_rent, medical, ta, fa, gross, p_cnt, a_cnt, h_cnt, l_cnt, payable_days, absent_deduction, ot_hours, ot_rate, ot_amount, net_salary))
            rec_id = cursor.lastrowid
            
        updated_records.append({
            'id': rec_id,
            'emp_id': card,
            'name': name,
            'designation': desig,
            'section': sec,
            'month': month_str,
            'present_days': p_cnt,
            'absent_days': a_cnt,
            'leave_days': l_cnt,
            'holiday_days': h_cnt,
            'ot_hours': ot_hours,
            'net_salary': net_salary,
            'total_payable': total_payable
        })
        
    conn.commit()
    conn.close()
    
    if emp_id_arg and updated_records:
        r = updated_records[0]
        return jsonify({
            'success': True,
            'message': f"কর্মী {r['name']} (কার্ড: {r['emp_id']}) এর {month_str} মাসের হাজিরা (উপস্থিতি: {r['present_days']} দিন, ছুটি: {r['leave_days']} দিন, অনুপস্থিত: {r['absent_days']} দিন, ওটি: {r['ot_hours']} ঘণ্টা) সফলভাবে স্যালারি শিটে ইনপুট হয়েছে।",
            'record': r
        })
    else:
        return jsonify({
            'success': True,
            'message': f"মোট {len(updated_records)} জন কর্মীর {month_str} মাসের বায়োমেট্রিক হাজিরা ও ওভারটাইম ডাটা স্যালারি শিটে সফলভাবে সিঙ্ক ও ইনপুট হয়েছে।",
            'month': month_str,
            'count': len(updated_records),
            'records': updated_records
        })


# =====================================================================
# LIVE MONTH-TO-DATE (MTD) SALARY ENGINE & EXCEL EXPORT (READ-ONLY)
# =====================================================================

def _calc_live_mtd_payroll(year, month, up_to_day=None, formula='bla_prorata',
                           preloaded_punches=None, preloaded_manual=None, preloaded_emps=None):
    """
    Calculate live Month-to-Date (MTD) earned salary up to `up_to_day` (default: today for current month,
    or last day for past months) strictly from biometric punches, manual attendance, approved leaves,
    and declared factory/govt holidays — without touching saved `payroll_records` or external uploads.
    """
    _, num_days = calendar.monthrange(year, month)
    today_d = bd_now().date()
    month_start = datetime(year, month, 1).date()
    month_str = month_start.strftime('%B %Y')
    ym_str = f"{year:04d}-{month:02d}"

    if up_to_day is None:
        if (year, month) == (today_d.year, today_d.month):
            cutoff_day = today_d.day
        elif month_start > today_d:
            cutoff_day = 1
        else:
            cutoff_day = num_days
    else:
        try:
            cutoff_day = max(1, min(num_days, int(up_to_day)))
        except Exception:
            cutoff_day = today_d.day if (year, month) == (today_d.year, today_d.month) else num_days

    as_of_date = datetime(year, month, cutoff_day).date()
    as_of_str = as_of_date.strftime('%Y-%m-%d')
    formula_mode = 'payable_days_gross' if str(formula or '').strip() == 'payable_days_gross' else 'bla_prorata'

    if preloaded_punches is not None:
        card_punches = preloaded_punches
    else:
        card_punches, _ = get_month_punches_all(year, month)

    if preloaded_manual is not None:
        month_manual_map = preloaded_manual
    else:
        month_manual_map = get_month_manual_attendance_map(year, month)

    if preloaded_emps is not None:
        emp_rows = preloaded_emps
    else:
        conn = get_db()
        cur = conn.cursor()
        cur.execute("""
            SELECT id, emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade,
                   gross_salary, joining_date_en, joining_date_bn,
                   leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
            FROM employees ORDER BY CAST(emp_id_en AS INTEGER) ASC
        """)
        emp_rows = cur.fetchall()
        conn.close()

    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}

    records = []
    sec_summary_map = {}

    tot_monthly_gross = 0.0
    tot_accrued_gross = 0.0
    tot_deduction = 0.0
    tot_earned_net = 0.0
    tot_ot_hours = 0.0
    tot_ot_amount = 0.0
    tot_payable = 0.0
    active_workers = 0
    inactive_workers = 0

    for row in emp_rows:
        db_id = row['id']
        card = str(row['emp_id_en'] or '').strip()
        if not card:
            continue
        name_en = row['name_en'] or row['name_bn'] or f"Employee {card}"
        name_bn = row['name_bn'] or name_en
        desig = row['designation_en'] or row['designation_bn'] or 'Worker'
        sec = (row['section_en'] or 'Production').strip()
        grade = str(row['grade'] or '4')
        gross = float(row['gross_salary']) if row['gross_salary'] else 12500.0
        join_raw = (row['joining_date_en'] or row['joining_date_bn'] or '').strip()
        join_d = _parse_any_date(join_raw)

        # Salary structure: Dec 2026+ joiners OR employees migrated to 2026 Gazette use Med 1000, TA 730, Food 1500 = 3230;
        # Pre-Dec 2026 employees remain on Gazette 2023 (Med 750, TA 450, Food 1250 = 2450) until Jan 2027 Gazette is applied.
        emp_gy = str(row['gazette_year'] or '').strip() if 'gazette_year' in row.keys() else ''
        is_g2026 = bool((join_d and join_d >= date(2026, 12, 1)) or emp_gy == '2026')
        if is_g2026:
            medical = 1000.0
            ta = 730.0
            fa = 1500.0
            if gross <= 13505.0 or 'trainee' in grade.lower() or 'ট্রেনি' in grade:
                basic = 6850.0
                house_rent = 3425.0
            else:
                basic = round((gross - 3230.0) / 1.5, 2)
                house_rent = round(basic * 0.5, 2)
        else:
            medical = 750.0
            ta = 450.0
            fa = 1250.0
            if gross <= 9875.0 or 'trainee' in grade.lower() or 'ট্রেনি' in grade:
                basic = 4950.0
                house_rent = 2475.0
            else:
                basic = round((gross - 2450.0) / 1.5, 2)
                house_rent = round(basic * 0.5, 2)

        is_ho = card in ho_cards or 'office' in sec.lower() or 'manager' in desig.lower() or 'executive' in desig.lower()
        is_exempt = is_exempt_from_ot(sec, desig, card)
        ot_rate = 0.0 if is_exempt else round(basic / 104.0, 2)

        # Determine start day within this month (respect mid-month joining)
        if join_d and join_d > as_of_date:
            start_day = cutoff_day + 1  # Not yet joined by as_of_date
        elif join_d and join_d > month_start:
            start_day = join_d.day
        else:
            start_day = 1

        eligible_days = max(0, cutoff_day - start_day + 1)
        w_pts = card_punches.get(card, [])
        emp_man = month_manual_map.get(card, {})
        ld = get_employee_leave_dates(
            row['leave_records'], row['leave_cl_taken'], row['leave_sl_taken'],
            row['leave_el_taken'], row['leave_start_date']
        )

        wk_cache = {}
        p_cnt = 0
        late_cnt = 0
        l_cnt = 0
        h_cnt = 0
        a_cnt = 0
        night_pend_cnt = 0
        ot_hrs = 0.0

        for d_num in range(start_day, cutoff_day + 1):
            cur_date = datetime(year, month, d_num).date()
            cur_d_str = cur_date.strftime('%Y-%m-%d')
            res = evaluate_worker_day(
                card=card,
                cur_date=cur_date,
                all_punches=w_pts,
                section=sec,
                designation=desig,
                is_ho=is_ho,
                leave_dates=ld,
                week_cache=wk_cache,
                manual_rec=emp_man.get(cur_d_str)
            )
            st = res['status']
            if st in ('Present', 'Late'):
                p_cnt += 1
                if st == 'Late':
                    late_cnt += 1
            elif st == 'Leave':
                l_cnt += 1
            elif st in ('Weekend', 'Holiday'):
                h_cnt += 1
            elif st == 'NightPending':
                night_pend_cnt += 1
            elif st == 'Absent':
                a_cnt += 1

            if not is_exempt:
                ot_hrs += float(res.get('ot_hours') or 0.0)

        ot_hrs = round(ot_hrs, 1)
        ot_amount = round(ot_hrs * ot_rate, 2)
        accrued_gross = round((gross / float(num_days)) * eligible_days, 2) if eligible_days > 0 else 0.0

        if eligible_days == 0:
            payable_days = 0
            absent_deduction = 0.0
            earned_net = 0.0
            is_inactive = True
            status_note = 'যোগদান হয়নি'
        elif p_cnt == 0 and l_cnt == 0 and night_pend_cnt == 0:
            # No presence or leave in the elapsed period -> don't pay unpaid Fridays/allowances
            payable_days = 0
            absent_deduction = accrued_gross
            earned_net = 0.0
            is_inactive = True
            status_note = 'কোনো হাজিরা নেই'
        else:
            payable_days = p_cnt + l_cnt + h_cnt + night_pend_cnt
            is_inactive = False
            status_note = ''
            if formula_mode == 'payable_days_gross':
                earned_net = round((gross / float(num_days)) * payable_days, 2)
                absent_deduction = round(max(0.0, accrued_gross - earned_net), 2)
            else:
                absent_deduction = round((basic / float(num_days)) * a_cnt, 2)
                earned_net = round(max(0.0, accrued_gross - absent_deduction), 2)

        total_payable = round(earned_net + ot_amount, 2)

        if is_inactive:
            inactive_workers += 1
        else:
            active_workers += 1

        tot_monthly_gross += gross
        tot_accrued_gross += accrued_gross
        tot_deduction += absent_deduction
        tot_earned_net += earned_net
        tot_ot_hours += ot_hrs
        tot_ot_amount += ot_amount
        tot_payable += total_payable

        if sec not in sec_summary_map:
            sec_summary_map[sec] = {
                'section': sec,
                'total_workers': 0,
                'active_workers': 0,
                'monthly_gross': 0.0,
                'accrued_gross': 0.0,
                'absent_deduction': 0.0,
                'earned_net': 0.0,
                'ot_hours': 0.0,
                'ot_amount': 0.0,
                'total_payable': 0.0
            }
        sm = sec_summary_map[sec]
        sm['total_workers'] += 1
        if not is_inactive:
            sm['active_workers'] += 1
        sm['monthly_gross'] = round(sm['monthly_gross'] + gross, 2)
        sm['accrued_gross'] = round(sm['accrued_gross'] + accrued_gross, 2)
        sm['absent_deduction'] = round(sm['absent_deduction'] + absent_deduction, 2)
        sm['earned_net'] = round(sm['earned_net'] + earned_net, 2)
        sm['ot_hours'] = round(sm['ot_hours'] + ot_hrs, 1)
        sm['ot_amount'] = round(sm['ot_amount'] + ot_amount, 2)
        sm['total_payable'] = round(sm['total_payable'] + total_payable, 2)

        records.append({
            'db_id': db_id,
            'emp_id': card,
            'name': name_en,
            'name_bn': name_bn,
            'designation': desig,
            'section': sec,
            'grade': grade,
            'joining_date': join_raw,
            'gross': round(gross, 2),
            'basic': basic,
            'house_rent': house_rent,
            'medical': medical,
            'ta': ta,
            'fa': fa,
            'eligible_days': eligible_days,
            'present_days': p_cnt,
            'late_days': late_cnt,
            'leave_days': l_cnt,
            'holiday_days': h_cnt,
            'absent_days': a_cnt,
            'night_pending_days': night_pend_cnt,
            'payable_days': payable_days,
            'accrued_gross': accrued_gross,
            'absent_deduction': absent_deduction,
            'earned_net': earned_net,
            'ot_hours': ot_hrs,
            'ot_rate': ot_rate,
            'ot_amount': ot_amount,
            'total_payable': total_payable,
            'is_inactive': is_inactive,
            'status_note': status_note
        })

    sec_order = ['Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Factory staff', 'Head Office', 'Office / Home Staff']
    section_summary = sorted(
        sec_summary_map.values(),
        key=lambda x: (sec_order.index(x['section']) if x['section'] in sec_order else 99, x['section'])
    )

    progress_pct = round((cutoff_day / float(num_days)) * 100.0, 1)

    return {
        'success': True,
        'meta': {
            'month_str': month_str,
            'ym': ym_str,
            'year': year,
            'month': month,
            'as_of_date': as_of_str,
            'as_of_date_bn': _iso_to_bn_date(as_of_str),
            'as_of_day': cutoff_day,
            'days_in_month': num_days,
            'progress_pct': progress_pct,
            'is_current_month': ((year, month) == (today_d.year, today_d.month)),
            'today_date': today_d.strftime('%Y-%m-%d'),
            'formula': formula_mode,
            'total_workers': len(records),
            'active_workers': active_workers,
            'inactive_workers': inactive_workers
        },
        'totals': {
            'monthly_gross': round(tot_monthly_gross, 2),
            'accrued_gross': round(tot_accrued_gross, 2),
            'absent_deduction': round(tot_deduction, 2),
            'earned_net': round(tot_earned_net, 2),
            'total_ot_hours': round(tot_ot_hours, 1),
            'total_ot_amount': round(tot_ot_amount, 2),
            'total_payable': round(tot_payable, 2)
        },
        'section_summary': section_summary,
        'records': records
    }


@app.route('/api/payroll/live-mtd', methods=['GET'])
def api_payroll_live_mtd():
    date_arg = (request.args.get('date') or '').strip()
    month_arg = (request.args.get('month') or '').strip()
    formula_arg = (request.args.get('formula') or 'bla_prorata').strip()

    today_d = bd_now().date()
    up_to_day = None
    if date_arg:
        parsed_d = _parse_any_date(date_arg)
        if parsed_d:
            year, month, up_to_day = parsed_d.year, parsed_d.month, parsed_d.day
        else:
            year, month = today_d.year, today_d.month
            up_to_day = today_d.day
    elif month_arg:
        year, month, _, _ = parse_month_param(month_arg)
    else:
        year, month, up_to_day = today_d.year, today_d.month, today_d.day

    res = _calc_live_mtd_payroll(year, month, up_to_day=up_to_day, formula=formula_arg)
    return jsonify(res)


@app.route('/api/payroll/live-mtd/export-excel', methods=['GET'])
def api_payroll_live_mtd_export_excel():
    import openpyxl
    from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
    from openpyxl.utils import get_column_letter

    date_arg = (request.args.get('date') or '').strip()
    month_arg = (request.args.get('month') or '').strip()
    formula_arg = (request.args.get('formula') or 'bla_prorata').strip()
    sec_filter_raw = (request.args.get('section') or '').strip()
    sec_filter = sec_filter_raw.lower()

    today_d = bd_now().date()
    up_to_day = None
    if date_arg:
        parsed_d = _parse_any_date(date_arg)
        if parsed_d:
            year, month, up_to_day = parsed_d.year, parsed_d.month, parsed_d.day
        else:
            year, month, up_to_day = today_d.year, today_d.month, today_d.day
    elif month_arg:
        year, month, _, _ = parse_month_param(month_arg)
    else:
        year, month, up_to_day = today_d.year, today_d.month, today_d.day

    data = _calc_live_mtd_payroll(year, month, up_to_day=up_to_day, formula=formula_arg)
    meta = data['meta']
    all_recs = data['records']

    sec_order = ['Head Office', 'Factory staff', 'Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Office / Home Staff']
    grouped_map = {}
    for r in all_recs:
        sk = (r.get('section') or 'Production').strip()
        if sec_filter and sk.lower() != sec_filter:
            continue
        grouped_map.setdefault(sk, []).append(r)

    ordered_secs = sorted(
        grouped_map.keys(),
        key=lambda s: (sec_order.index(s) if s in sec_order else 99, s)
    )

    wb = openpyxl.Workbook()
    thin = Side(border_style="thin", color="94A3B8")
    bdr = Border(left=thin, right=thin, top=thin, bottom=thin)
    hdr_fill = PatternFill("solid", fgColor="0F766E")
    sec_fill = PatternFill("solid", fgColor="DBEAFE")
    sub_row_fill = PatternFill("solid", fgColor="F1F5F9")
    pay_fill = PatternFill("solid", fgColor="CCFBF1")
    tot_fill = PatternFill("solid", fgColor="CBD5E1")

    formula_lbl = "Payable Days Pro-Rata Gross" if meta['formula'] == 'payable_days_gross' else "BLA 2006 Pro-Rata (Basic Absent Deduction)"
    headers = [
        'SL', 'Card No', 'Name of Employee', 'Designation', 'Section',
        'Monthly Gross', 'Basic', 'P', 'A', 'L', 'H', 'Pay Days',
        'MTD Gross', 'Abs. Ded', 'MTD Net Salary', 'OT Hrs', 'OT Amount', 'MTD Total Payable'
    ]
    widths = [5, 10, 26, 20, 14, 13, 11, 5, 5, 5, 5, 9, 12, 11, 14, 8, 12, 16]

    def _safe_sheet_name(raw_name):
        clean = re.sub(r'[\[\]\*\?/\\:]', '-', str(raw_name or 'Sheet')).strip()
        return clean[:31] or 'Sheet'

    def _write_worker_sheet(ws, title_line, sections_to_write, show_section_headers=True):
        ws.merge_cells('A1:R1')
        ws['A1'] = title_line
        ws['A1'].font = Font(name="Calibri", size=13, bold=True, color="0F172A")
        ws['A1'].alignment = Alignment(horizontal="center")

        ws.merge_cells('A2:R2')
        ws['A2'] = f"Period: {meta['month_str']} (Day 1 to {meta['as_of_day']} of {meta['days_in_month']} | As of {meta['as_of_date']}) — Formula: {formula_lbl}"
        ws['A2'].font = Font(name="Calibri", size=10, italic=True, color="334155")
        ws['A2'].alignment = Alignment(horizontal="center")

        row_idx = 4
        for c_i, h_txt in enumerate(headers, 1):
            cell = ws.cell(row=row_idx, column=c_i, value=h_txt)
            cell.font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
            cell.fill = hdr_fill
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.border = bdr
        ws.row_dimensions[row_idx].height = 24

        g_mg = g_ag = g_ded = g_net = g_oth = g_ota = g_tot = 0.0
        g_cnt = 0

        for sec_name in sections_to_write:
            sec_recs = grouped_map.get(sec_name, [])
            if not sec_recs:
                continue
            if show_section_headers:
                row_idx += 1
                ws.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=18)
                sc = ws.cell(row=row_idx, column=1, value=f"SECTION: {sec_name.upper()} ({len(sec_recs)} Workers)")
                sc.font = Font(name="Calibri", size=10.5, bold=True, color="1E3A8A")
                sc.fill = sec_fill
                sc.alignment = Alignment(horizontal="left", vertical="center")
                for ci_b in range(1, 19):
                    ws.cell(row=row_idx, column=ci_b).border = bdr
                    ws.cell(row=row_idx, column=ci_b).fill = sec_fill
                ws.row_dimensions[row_idx].height = 20

            s_mg = s_ag = s_ded = s_net = s_oth = s_ota = s_tot = 0.0
            for idx, r in enumerate(sec_recs, 1):
                row_idx += 1
                vals = [
                    idx, r['emp_id'], r['name'], r['designation'], r['section'],
                    round(r['gross']), round(r['basic']), r['present_days'], r['absent_days'],
                    r['leave_days'], r['holiday_days'], r['payable_days'],
                    round(r['accrued_gross']), round(r['absent_deduction']), round(r['earned_net']),
                    r['ot_hours'], round(r['ot_amount']), round(r['total_payable'])
                ]
                s_mg += r['gross']; s_ag += r['accrued_gross']; s_ded += r['absent_deduction']
                s_net += r['earned_net']; s_oth += r['ot_hours']; s_ota += r['ot_amount']; s_tot += r['total_payable']
                for c_i, v in enumerate(vals, 1):
                    cell = ws.cell(row=row_idx, column=c_i, value=v)
                    cell.font = Font(name="Calibri", size=10, bold=(c_i in (15, 18)))
                    cell.border = bdr
                    if c_i in (3, 4, 5):
                        cell.alignment = Alignment(horizontal="left", vertical="center")
                    elif c_i in (6, 7, 13, 14, 15, 17, 18):
                        cell.alignment = Alignment(horizontal="right", vertical="center")
                        cell.number_format = '#,##0'
                    else:
                        cell.alignment = Alignment(horizontal="center", vertical="center")
                    if c_i == 18:
                        cell.fill = pay_fill

            g_mg += s_mg; g_ag += s_ag; g_ded += s_ded; g_net += s_net
            g_oth += s_oth; g_ota += s_ota; g_tot += s_tot; g_cnt += len(sec_recs)

            if show_section_headers:
                row_idx += 1
                sub_vals = [
                    '', '', f"SUB-TOTAL — {sec_name} ({len(sec_recs)} Workers)", '', '',
                    round(s_mg), '', '', '', '', '', '',
                    round(s_ag), round(s_ded), round(s_net), round(s_oth, 1), round(s_ota), round(s_tot)
                ]
                for c_i, v in enumerate(sub_vals, 1):
                    cell = ws.cell(row=row_idx, column=c_i, value=v)
                    cell.font = Font(name="Calibri", size=10, bold=True, color="0F172A")
                    cell.fill = sub_row_fill
                    cell.border = bdr
                    if c_i in (6, 13, 14, 15, 17, 18):
                        cell.alignment = Alignment(horizontal="right", vertical="center")
                        cell.number_format = '#,##0'
                    elif c_i == 3:
                        cell.alignment = Alignment(horizontal="left", vertical="center")
                    else:
                        cell.alignment = Alignment(horizontal="center", vertical="center")

        row_idx += 1
        tot_vals = [
            '', '', f"GRAND TOTAL ({g_cnt} Workers)", '', '',
            round(g_mg), '', '', '', '', '', '',
            round(g_ag), round(g_ded), round(g_net), round(g_oth, 1), round(g_ota), round(g_tot)
        ]
        for c_i, v in enumerate(tot_vals, 1):
            cell = ws.cell(row=row_idx, column=c_i, value=v)
            cell.font = Font(name="Calibri", size=10.5, bold=True)
            cell.fill = tot_fill
            cell.border = bdr
            if c_i in (6, 13, 14, 15, 17, 18):
                cell.alignment = Alignment(horizontal="right", vertical="center")
                cell.number_format = '#,##0'
            elif c_i == 3:
                cell.alignment = Alignment(horizontal="left", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="center", vertical="center")

        for i, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE
        ws.page_setup.paperSize = ws.PAPERSIZE_A4
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
        ws.sheet_properties.pageSetUpPr.fitToPage = True

    if sec_filter and ordered_secs:
        sec_only = ordered_secs[0]
        ws = wb.active
        ws.title = _safe_sheet_name(sec_only)
        _write_worker_sheet(
            ws,
            f"FAIR POLY LTD. — LIVE MTD SALARY SHEET (SECTION: {sec_only.upper()})",
            [sec_only],
            show_section_headers=False
        )
        safe_sec_slug = re.sub(r'[^A-Za-z0-9_-]+', '_', sec_only).strip('_')
        fname = f"FairPoly_Live_MTD_Salary_{safe_sec_slug}_{meta['as_of_date']}.xlsx"
    else:
        # Sheet 1: Section-wise Summary
        ws_sum = wb.active
        ws_sum.title = "Section Summary"
        ws_sum.merge_cells('A1:I1')
        ws_sum['A1'] = "FAIR POLY LTD. — SECTION-WISE LIVE MTD SALARY SUMMARY"
        ws_sum['A1'].font = Font(name="Calibri", size=13, bold=True, color="0F172A")
        ws_sum['A1'].alignment = Alignment(horizontal="center")
        ws_sum.merge_cells('A2:I2')
        ws_sum['A2'] = f"Period: {meta['month_str']} (Day 1 to {meta['as_of_day']} of {meta['days_in_month']} | As of {meta['as_of_date']}) — {formula_lbl}"
        ws_sum['A2'].font = Font(name="Calibri", size=10, italic=True, color="334155")
        ws_sum['A2'].alignment = Alignment(horizontal="center")

        sum_hdrs = ['SL', 'Section', 'Active/Total', 'Monthly Gross', 'MTD Gross', 'Abs. Ded', 'MTD Net Salary', 'OT Hours', 'MTD Total Payable']
        for c_i, h_txt in enumerate(sum_hdrs, 1):
            c_h = ws_sum.cell(row=4, column=c_i, value=h_txt)
            c_h.font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
            c_h.fill = hdr_fill
            c_h.alignment = Alignment(horizontal="center", vertical="center")
            c_h.border = bdr
        r_s = 4
        t_act = t_tot = 0
        t_mg = t_ag = t_dd = t_nt = t_oh = t_tp = 0.0
        for idx_s, s_item in enumerate(data.get('section_summary', []), 1):
            r_s += 1
            t_act += s_item['active_workers']; t_tot += s_item['total_workers']
            t_mg += s_item['monthly_gross']; t_ag += s_item['accrued_gross']; t_dd += s_item['absent_deduction']
            t_nt += s_item['earned_net']; t_oh += s_item['ot_hours']; t_tp += s_item['total_payable']
            s_vals = [
                idx_s, s_item['section'], f"{s_item['active_workers']}/{s_item['total_workers']}",
                round(s_item['monthly_gross']), round(s_item['accrued_gross']), round(s_item['absent_deduction']),
                round(s_item['earned_net']), round(s_item['ot_hours'], 1), round(s_item['total_payable'])
            ]
            for c_i, v in enumerate(s_vals, 1):
                cell = ws_sum.cell(row=r_s, column=c_i, value=v)
                cell.font = Font(name="Calibri", size=10, bold=(c_i in (2, 7, 9)))
                cell.border = bdr
                if c_i == 2:
                    cell.alignment = Alignment(horizontal="left", vertical="center")
                elif c_i in (4, 5, 6, 7, 9):
                    cell.alignment = Alignment(horizontal="right", vertical="center")
                    cell.number_format = '#,##0'
                else:
                    cell.alignment = Alignment(horizontal="center", vertical="center")
                if c_i == 9:
                    cell.fill = pay_fill
        r_s += 1
        gt_vals = ['', 'GRAND TOTAL', f"{t_act}/{t_tot}", round(t_mg), round(t_ag), round(t_dd), round(t_nt), round(t_oh, 1), round(t_tp)]
        for c_i, v in enumerate(gt_vals, 1):
            cell = ws_sum.cell(row=r_s, column=c_i, value=v)
            cell.font = Font(name="Calibri", size=10.5, bold=True)
            cell.fill = tot_fill
            cell.border = bdr
            if c_i in (4, 5, 6, 7, 9):
                cell.alignment = Alignment(horizontal="right", vertical="center")
                cell.number_format = '#,##0'
            else:
                cell.alignment = Alignment(horizontal="center", vertical="center")
        for i, w in enumerate([5, 22, 13, 15, 14, 13, 16, 11, 18], 1):
            ws_sum.column_dimensions[get_column_letter(i)].width = w

        # Sheet 2: All Sections Grouped
        ws_all = wb.create_sheet(title="All Sections Grouped")
        _write_worker_sheet(ws_all, "FAIR POLY LTD. — LIVE MTD SALARY SHEET (SECTION-WISE GROUPED)", ordered_secs, show_section_headers=True)

        # Sheets 3..N: Separate sheet per Section!
        for sec_name in ordered_secs:
            ws_sec = wb.create_sheet(title=_safe_sheet_name(sec_name))
            _write_worker_sheet(ws_sec, f"FAIR POLY LTD. — LIVE MTD SALARY SHEET (SECTION: {sec_name.upper()})", [sec_name], show_section_headers=False)

        fname = f"FairPoly_Live_MTD_SectionWise_{meta['as_of_date']}.xlsx"

    bio = io.BytesIO()
    wb.save(bio)
    bio.seek(0)
    return send_file(
        bio,
        as_attachment=True,
        download_name=fname,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )


# =====================================================================
# MONTHLY WORKER-WISE OT SUBTOTAL API & EXCEL EXPORT
# =====================================================================

def _get_available_ot_months():
    """Return sorted (newest-first) list of 'Month YYYY' strings from biometric_punches + manual_attendance."""
    ym_set = set()
    try:
        conn = get_db()
        cur = conn.cursor()
        for r in cur.execute("SELECT DISTINCT substr(punch_date, 1, 7) FROM biometric_punches WHERE punch_date IS NOT NULL").fetchall():
            if r[0] and len(r[0]) == 7:
                ym_set.add(r[0])
        for r in cur.execute("SELECT DISTINCT substr(att_date, 1, 7) FROM manual_attendance WHERE att_date IS NOT NULL").fetchall():
            if r[0] and len(r[0]) == 7:
                ym_set.add(r[0])
        conn.close()
    except Exception as e:
        print("Error collecting OT months:", e)
    ym_set.add(datetime.now().strftime('%Y-%m'))
    months_desc = []
    for ym_val in sorted(ym_set, reverse=True):
        try:
            dt = datetime.strptime(ym_val, '%Y-%m')
            months_desc.append({
                'ym': ym_val,
                'year': dt.year,
                'month': dt.month,
                'label': dt.strftime('%B %Y'),
                'short': dt.strftime('%b %y')
            })
        except Exception:
            pass
    return months_desc


def _calc_worker_ot_rate(gross, section, designation, card):
    basic = round((float(gross or 12500.0) - 2450.0) / 1.5, 2)
    if is_exempt_from_ot(section, designation, card):
        return basic, 0.0, True
    return basic, round(basic / 104.0, 2), False


def _build_monthly_ot_subtotal_single(year, month):
    """Build single-month day-by-day (1..31) OT subtotal report for every worker + section subtotals."""
    _, num_days = calendar.monthrange(year, month)
    month_str = datetime(year, month, 1).strftime('%B %Y')
    ym_str = f"{year:04d}-{month:02d}"

    card_punches, _ = get_month_punches_all(year, month)
    month_manual_map = get_month_manual_attendance_map(year, month)
    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}

    conn = get_db()
    cur = conn.cursor()
    cur.execute("""
        SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees ORDER BY CAST(emp_id_en AS INTEGER) ASC
    """)
    db_emps = cur.fetchall()
    conn.close()

    hmap_ot = _get_active_holidays_map()
    day_headers = []
    for d in range(1, num_days + 1):
        dt = datetime(year, month, d).date()
        hinfo = hmap_ot.get(dt)
        day_headers.append({
            'day': d,
            'date': dt.strftime('%Y-%m-%d'),
            'is_friday': (dt.weekday() == 4),
            'is_holiday': bool(hinfo),
            'holiday_title': (hinfo.get('title_bn') if hinfo else '')
        })

    day_totals = [0.0] * num_days
    records = []
    sec_map = {}
    grand_ot_hours = 0.0
    grand_ot_amount = 0.0
    ot_worker_count = 0

    for row in db_emps:
        card = str(row[0]).strip()
        name = row[1] or row[2] or f"Employee {card}"
        desig = row[3] or row[4] or 'Worker'
        sec = row[5] or 'Production'
        gross = float(row[7]) if row[7] else 12500.0
        basic, ot_rate, is_exempt = _calc_worker_ot_rate(gross, sec, desig, card)

        is_ho = card in ho_cards or 'manager' in desig.lower() or 'executive' in desig.lower()
        w_pts = card_punches.get(card, [])
        ld = get_employee_leave_dates(row[8], row[9], row[10], row[11], row[12])
        st = calc_single_worker_month(
            card, year, month, w_pts,
            is_ho=is_ho, leave_dates=ld, section=sec, designation=desig,
            manual_map=month_manual_map.get(card, {})
        )

        daily_ot = []
        ot_days_cnt = 0
        for idx, dl in enumerate(st['day_logs']):
            h = 0.0 if is_exempt else round(float(dl.get('ot_hours') or 0), 1)
            daily_ot.append(h)
            if h > 0:
                ot_days_cnt += 1
                day_totals[idx] = round(day_totals[idx] + h, 1)

        sub_hrs = 0.0 if is_exempt else round(sum(daily_ot), 1)
        sub_tk = 0.0 if is_exempt else round(sub_hrs * ot_rate, 2)
        if sub_hrs > 0:
            ot_worker_count += 1

        grand_ot_hours = round(grand_ot_hours + sub_hrs, 1)
        grand_ot_amount = round(grand_ot_amount + sub_tk, 2)

        if sec not in sec_map:
            sec_map[sec] = {
                'section': sec,
                'worker_count': 0,
                'ot_worker_count': 0,
                'subtotal_ot_hours': 0.0,
                'subtotal_ot_amount': 0.0
            }
        sec_map[sec]['worker_count'] += 1
        if sub_hrs > 0:
            sec_map[sec]['ot_worker_count'] += 1
        sec_map[sec]['subtotal_ot_hours'] = round(sec_map[sec]['subtotal_ot_hours'] + sub_hrs, 1)
        sec_map[sec]['subtotal_ot_amount'] = round(sec_map[sec]['subtotal_ot_amount'] + sub_tk, 2)

        records.append({
            'card_no': card,
            'name': name,
            'designation': desig,
            'section': sec,
            'gross': gross,
            'basic': basic,
            'ot_rate': ot_rate,
            'is_ot_exempt': is_exempt,
            'present_days': st['present_days'],
            'ot_days_count': ot_days_cnt,
            'daily_ot': daily_ot,
            'subtotal_ot_hours': sub_hrs,
            'subtotal_ot_amount': sub_tk
        })

    sec_order = ['Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Factory staff', 'Head Office']
    section_subtotals = sorted(
        sec_map.values(),
        key=lambda x: (sec_order.index(x['section']) if x['section'] in sec_order else 99, x['section'])
    )

    return {
        'month': month_str,
        'ym': ym_str,
        'year': year,
        'month_num': month,
        'num_days': num_days,
        'day_headers': day_headers,
        'day_totals': day_totals,
        'records': records,
        'section_subtotals': section_subtotals,
        'summary': {
            'total_workers': len(records),
            'ot_worker_count': ot_worker_count,
            'total_ot_hours': grand_ot_hours,
            'total_ot_amount': grand_ot_amount
        }
    }


def _build_monthly_ot_subtotal_all_months():
    """Fast all-months worker-wise monthly OT subtotal matrix using single-query punch loading."""
    months_desc = _get_available_ot_months()
    months_asc = list(reversed(months_desc))  # Chronological: May 2026 .. Dec 2026
    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}

    conn = get_db()
    cur = conn.cursor()
    cur.execute("""
        SELECT emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees ORDER BY CAST(emp_id_en AS INTEGER) ASC
    """)
    db_emps = cur.fetchall()

    # Load ALL biometric punches once into memory grouped by emp_pin
    all_punches_by_pin = {}
    for pin, ptime in cur.execute("SELECT emp_pin, punch_time FROM biometric_punches ORDER BY punch_time ASC").fetchall():
        pk = str(pin).strip()
        try:
            dt = datetime.strptime(ptime, '%Y-%m-%d %H:%M:%S')
        except Exception:
            continue
        if pk not in all_punches_by_pin:
            all_punches_by_pin[pk] = []
        all_punches_by_pin[pk].append(dt)

    # Load ALL manual attendance once grouped by emp_id -> att_date
    all_manual_by_emp = {}
    for mr in cur.execute("SELECT * FROM manual_attendance").fetchall():
        ek = str(mr['emp_id']).strip()
        if ek not in all_manual_by_emp:
            all_manual_by_emp[ek] = {}
        all_manual_by_emp[ek][mr['att_date']] = dict(mr)
    conn.close()

    # Precompute date bounds for each month (including Sat-Thu week padding)
    month_bounds = {}
    for m_info in months_asc:
        y, mo = m_info['year'], m_info['month']
        _, nd = calendar.monthrange(y, mo)
        start_d = datetime(y, mo, 1).date() - timedelta(days=7)
        end_d = datetime(y, mo, nd).date() + timedelta(days=7)
        month_bounds[m_info['ym']] = (start_d, end_d)

    month_totals_hours = {m['ym']: 0.0 for m in months_asc}
    month_totals_amount = {m['ym']: 0.0 for m in months_asc}
    sec_map = {}
    records = []
    grand_ot_hours = 0.0
    grand_ot_amount = 0.0
    ot_worker_count = 0

    for row in db_emps:
        card = str(row[0]).strip()
        name = row[1] or row[2] or f"Employee {card}"
        desig = row[3] or row[4] or 'Worker'
        sec = row[5] or 'Production'
        gross = float(row[7]) if row[7] else 12500.0
        basic, ot_rate, is_exempt = _calc_worker_ot_rate(gross, sec, desig, card)
        is_ho = card in ho_cards or 'manager' in desig.lower() or 'executive' in desig.lower()
        ld = get_employee_leave_dates(row[8], row[9], row[10], row[11], row[12])
        emp_all_pts = all_punches_by_pin.get(card, [])
        emp_man = all_manual_by_emp.get(card, {})

        monthly_ot = {}
        monthly_taka = {}
        worker_total_hrs = 0.0
        worker_total_tk = 0.0

        for m_info in months_asc:
            ym = m_info['ym']
            if is_exempt:
                h = 0.0
                tk = 0.0
            else:
                s_d, e_d = month_bounds[ym]
                m_pts = [p for p in emp_all_pts if s_d <= p.date() <= e_d]
                if not m_pts and not emp_man:
                    h = 0.0
                else:
                    st = calc_single_worker_month(
                        card, m_info['year'], m_info['month'], m_pts,
                        is_ho=is_ho, leave_dates=ld, section=sec, designation=desig,
                        manual_map=emp_man
                    )
                    h = round(float(st['total_ot_hours'] or 0), 1)
                tk = round(h * ot_rate, 2)

            monthly_ot[ym] = h
            monthly_taka[ym] = tk
            worker_total_hrs = round(worker_total_hrs + h, 1)
            worker_total_tk = round(worker_total_tk + tk, 2)
            month_totals_hours[ym] = round(month_totals_hours[ym] + h, 1)
            month_totals_amount[ym] = round(month_totals_amount[ym] + tk, 2)

        if worker_total_hrs > 0:
            ot_worker_count += 1
        grand_ot_hours = round(grand_ot_hours + worker_total_hrs, 1)
        grand_ot_amount = round(grand_ot_amount + worker_total_tk, 2)

        if sec not in sec_map:
            sec_map[sec] = {
                'section': sec,
                'worker_count': 0,
                'ot_worker_count': 0,
                'subtotal_ot_hours': 0.0,
                'subtotal_ot_amount': 0.0
            }
        sec_map[sec]['worker_count'] += 1
        if worker_total_hrs > 0:
            sec_map[sec]['ot_worker_count'] += 1
        sec_map[sec]['subtotal_ot_hours'] = round(sec_map[sec]['subtotal_ot_hours'] + worker_total_hrs, 1)
        sec_map[sec]['subtotal_ot_amount'] = round(sec_map[sec]['subtotal_ot_amount'] + worker_total_tk, 2)

        records.append({
            'card_no': card,
            'name': name,
            'designation': desig,
            'section': sec,
            'gross': gross,
            'basic': basic,
            'ot_rate': ot_rate,
            'is_ot_exempt': is_exempt,
            'monthly_ot': monthly_ot,
            'monthly_taka': monthly_taka,
            'subtotal_ot_hours': worker_total_hrs,
            'subtotal_ot_amount': worker_total_tk
        })

    sec_order = ['Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Factory staff', 'Head Office']
    section_subtotals = sorted(
        sec_map.values(),
        key=lambda x: (sec_order.index(x['section']) if x['section'] in sec_order else 99, x['section'])
    )

    return {
        'months': months_asc,
        'month_totals_hours': month_totals_hours,
        'month_totals_amount': month_totals_amount,
        'records': records,
        'section_subtotals': section_subtotals,
        'summary': {
            'total_workers': len(records),
            'ot_worker_count': ot_worker_count,
            'total_months': len(months_asc),
            'total_ot_hours': grand_ot_hours,
            'total_ot_amount': grand_ot_amount
        }
    }


@app.route('/api/monthly-ot-subtotal', methods=['GET'])
def api_monthly_ot_subtotal():
    mode = request.args.get('mode', 'daily').strip().lower()
    month_arg = request.args.get('month', '').strip()
    avail_months_info = _get_available_ot_months()
    avail_months = [m['label'] for m in avail_months_info]

    if mode == 'all_months':
        all_data = _build_monthly_ot_subtotal_all_months()
        return jsonify({
            'success': True,
            'mode': 'all_months',
            'available_months': avail_months,
            **all_data
        })

    if not month_arg and avail_months:
        month_arg = avail_months[0]
    year, month, _, _ = parse_month_param(month_arg)
    single_data = _build_monthly_ot_subtotal_single(year, month)
    return jsonify({
        'success': True,
        'mode': 'daily',
        'available_months': avail_months,
        **single_data
    })


@app.route('/api/monthly-ot-subtotal/export-excel', methods=['GET'])
def api_export_monthly_ot_subtotal_excel():
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.utils import get_column_letter

    month_arg = request.args.get('month', '').strip()
    section_filter = request.args.get('section', '').strip()
    only_eligible = request.args.get('only_eligible', '0').strip() in ('1', 'true', 'yes')

    avail_months_info = _get_available_ot_months()
    if not month_arg and avail_months_info:
        month_arg = avail_months_info[0]['label']
    year, month, _, _ = parse_month_param(month_arg)

    single = _build_monthly_ot_subtotal_single(year, month)
    all_m = _build_monthly_ot_subtotal_all_months()

    def _keep(rec):
        if only_eligible and rec.get('is_ot_exempt'):
            return False
        if section_filter and rec.get('section', '').strip() != section_filter:
            return False
        return True

    single_recs = [r for r in single['records'] if _keep(r)]
    all_recs = [r for r in all_m['records'] if _keep(r)]

    wb = openpyxl.Workbook()
    thin = Side(border_style="thin", color="94A3B8")
    border_all = Border(left=thin, right=thin, top=thin, bottom=thin)
    hdr_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
    hdr_font = Font(bold=True, color="FFFFFF", size=10)
    fri_fill = PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid")
    sub_fill = PatternFill(start_color="FFF7ED", end_color="FFF7ED", fill_type="solid")
    tot_fill = PatternFill(start_color="E2E8F0", end_color="E2E8F0", fill_type="solid")
    sec_fill = PatternFill(start_color="DBEAFE", end_color="DBEAFE", fill_type="solid")
    center_al = Alignment(horizontal="center", vertical="center")
    left_al = Alignment(horizontal="left", vertical="center")
    right_al = Alignment(horizontal="right", vertical="center")

    # ---- SHEET 1: Day-wise Monthly OT Subtotal ----
    ws1 = wb.active
    ws1.title = f"OT_{single['ym']}"
    num_days = single['num_days']
    total_cols1 = 4 + num_days + 4  # SL, Card, Name, Section + days + OT Days, Subtotal Hrs, Rate, Subtotal Tk

    ws1.merge_cells(start_row=1, start_column=1, end_row=1, end_column=total_cols1)
    ws1.cell(1, 1, "FAIR POLY LTD. — MONTHLY WORKER-WISE OVERTIME (OT) SUBTOTAL REGISTER").font = Font(bold=True, size=14)
    ws1.cell(1, 1).alignment = center_al

    ws1.merge_cells(start_row=2, start_column=1, end_row=2, end_column=total_cols1)
    subtitle1 = f"Month: {single['month']}" + (f" | Section: {section_filter}" if section_filter else " | All Sections")
    ws1.cell(2, 1, subtitle1).font = Font(bold=True, size=11, color="C2410C")
    ws1.cell(2, 1).alignment = center_al

    headers1 = ['SL', 'Card No', 'Employee Name', 'Section'] + [str(d['day']) for d in single['day_headers']] + ['OT Days', 'OT Subtotal (Hrs)', 'OT Rate', 'OT Subtotal (Tk)']
    for c_idx, h_val in enumerate(headers1, 1):
        cell = ws1.cell(4, c_idx, h_val)
        cell.font = hdr_font
        cell.fill = hdr_fill
        cell.alignment = center_al
        cell.border = border_all

    cur_row = 5
    day_sums = [0.0] * num_days
    sum_ot_days = 0
    sum_hrs = 0.0
    sum_tk = 0.0

    for idx, r in enumerate(single_recs, 1):
        ws1.cell(cur_row, 1, idx).alignment = center_al
        ws1.cell(cur_row, 2, r['card_no']).alignment = center_al
        ws1.cell(cur_row, 3, r['name']).alignment = left_al
        ws1.cell(cur_row, 4, r['section']).alignment = center_al
        for d_i, h_val in enumerate(r['daily_ot']):
            c = ws1.cell(cur_row, 5 + d_i, h_val if h_val > 0 else "")
            c.alignment = center_al
            if single['day_headers'][d_i]['is_friday']:
                c.fill = fri_fill
            day_sums[d_i] = round(day_sums[d_i] + h_val, 1)

        c_days = ws1.cell(cur_row, 5 + num_days, r['ot_days_count'])
        c_days.alignment = center_al
        c_hrs = ws1.cell(cur_row, 6 + num_days, r['subtotal_ot_hours'])
        c_hrs.alignment = center_al
        c_hrs.font = Font(bold=True, color="C2410C")
        c_hrs.fill = sub_fill
        c_rate = ws1.cell(cur_row, 7 + num_days, r['ot_rate'])
        c_rate.alignment = right_al
        c_tk = ws1.cell(cur_row, 8 + num_days, round(r['subtotal_ot_amount']))
        c_tk.alignment = right_al
        c_tk.font = Font(bold=True, color="92400E")
        c_tk.fill = sub_fill

        for ci in range(1, total_cols1 + 1):
            ws1.cell(cur_row, ci).border = border_all

        sum_ot_days += r['ot_days_count']
        sum_hrs = round(sum_hrs + r['subtotal_ot_hours'], 1)
        sum_tk = round(sum_tk + r['subtotal_ot_amount'], 2)
        cur_row += 1

    # Grand Total row
    ws1.merge_cells(start_row=cur_row, start_column=1, end_row=cur_row, end_column=4)
    ws1.cell(cur_row, 1, f"GRAND TOTAL ({len(single_recs)} Workers)").alignment = right_al
    for d_i, ds in enumerate(day_sums):
        c = ws1.cell(cur_row, 5 + d_i, ds if ds > 0 else 0)
        c.alignment = center_al
    ws1.cell(cur_row, 5 + num_days, sum_ot_days).alignment = center_al
    ws1.cell(cur_row, 6 + num_days, sum_hrs).alignment = center_al
    ws1.cell(cur_row, 7 + num_days, "-").alignment = center_al
    ws1.cell(cur_row, 8 + num_days, round(sum_tk)).alignment = right_al
    for ci in range(1, total_cols1 + 1):
        c = ws1.cell(cur_row, ci)
        c.font = Font(bold=True, size=10)
        c.fill = tot_fill
        c.border = border_all

    # Column widths for Sheet 1
    ws1.column_dimensions['A'].width = 5
    ws1.column_dimensions['B'].width = 9
    ws1.column_dimensions['C'].width = 26
    ws1.column_dimensions['D'].width = 14
    for d_i in range(num_days):
        ws1.column_dimensions[get_column_letter(5 + d_i)].width = 4.5
    ws1.column_dimensions[get_column_letter(5 + num_days)].width = 9
    ws1.column_dimensions[get_column_letter(6 + num_days)].width = 16
    ws1.column_dimensions[get_column_letter(7 + num_days)].width = 10
    ws1.column_dimensions[get_column_letter(8 + num_days)].width = 16

    # ---- SHEET 2: All-Months Worker OT Subtotal Matrix ----
    ws2 = wb.create_sheet(title="All_Months_OT_Subtotal")
    m_list = all_m['months']
    total_cols2 = 6 + len(m_list) + 2  # SL, Card, Name, Designation, Section, OT Rate + months + Total Hrs, Total Tk

    ws2.merge_cells(start_row=1, start_column=1, end_row=1, end_column=total_cols2)
    ws2.cell(1, 1, "FAIR POLY LTD. — ALL MONTHS WORKER-WISE OT SUBTOTAL SUMMARY").font = Font(bold=True, size=14)
    ws2.cell(1, 1).alignment = center_al

    headers2 = ['SL', 'Card No', 'Employee Name', 'Designation', 'Section', 'OT Rate'] + [m['label'] for m in m_list] + ['Grand Subtotal (Hrs)', 'Grand Subtotal (Tk)']
    for c_idx, h_val in enumerate(headers2, 1):
        cell = ws2.cell(3, c_idx, h_val)
        cell.font = hdr_font
        cell.fill = hdr_fill
        cell.alignment = center_al
        cell.border = border_all

    r2 = 4
    m_col_sums = {m['ym']: 0.0 for m in m_list}
    tot2_hrs = 0.0
    tot2_tk = 0.0
    for idx, r in enumerate(all_recs, 1):
        ws2.cell(r2, 1, idx).alignment = center_al
        ws2.cell(r2, 2, r['card_no']).alignment = center_al
        ws2.cell(r2, 3, r['name']).alignment = left_al
        ws2.cell(r2, 4, r['designation']).alignment = left_al
        ws2.cell(r2, 5, r['section']).alignment = center_al
        ws2.cell(r2, 6, r['ot_rate']).alignment = right_al
        for mi, m_info in enumerate(m_list):
            ym = m_info['ym']
            hv = float(r['monthly_ot'].get(ym, 0) or 0)
            c = ws2.cell(r2, 7 + mi, hv if hv > 0 else 0)
            c.alignment = center_al
            m_col_sums[ym] = round(m_col_sums[ym] + hv, 1)

        ch = ws2.cell(r2, 7 + len(m_list), r['subtotal_ot_hours'])
        ch.alignment = center_al
        ch.font = Font(bold=True, color="C2410C")
        ch.fill = sub_fill
        ct = ws2.cell(r2, 8 + len(m_list), round(r['subtotal_ot_amount']))
        ct.alignment = right_al
        ct.font = Font(bold=True, color="92400E")
        ct.fill = sub_fill

        for ci in range(1, total_cols2 + 1):
            ws2.cell(r2, ci).border = border_all

        tot2_hrs = round(tot2_hrs + r['subtotal_ot_hours'], 1)
        tot2_tk = round(tot2_tk + r['subtotal_ot_amount'], 2)
        r2 += 1

    ws2.merge_cells(start_row=r2, start_column=1, end_row=r2, end_column=6)
    ws2.cell(r2, 1, f"GRAND TOTAL ({len(all_recs)} Workers)").alignment = right_al
    for mi, m_info in enumerate(m_list):
        ws2.cell(r2, 7 + mi, m_col_sums[m_info['ym']]).alignment = center_al
    ws2.cell(r2, 7 + len(m_list), tot2_hrs).alignment = center_al
    ws2.cell(r2, 8 + len(m_list), round(tot2_tk)).alignment = right_al
    for ci in range(1, total_cols2 + 1):
        c = ws2.cell(r2, ci)
        c.font = Font(bold=True, size=10)
        c.fill = tot_fill
        c.border = border_all

    # Section Subtotal Summary block below Sheet 2
    r2 += 2
    ws2.merge_cells(start_row=r2, start_column=1, end_row=r2, end_column=5)
    ws2.cell(r2, 1, "SECTION-WISE OT SUBTOTAL SUMMARY (ALL MONTHS)").font = Font(bold=True, size=11)
    ws2.cell(r2, 1).fill = sec_fill
    r2 += 1
    for ci, sh in enumerate(['Section', 'Total Workers', 'OT Workers', 'Subtotal OT (Hrs)', 'Subtotal OT (Tk)'], 1):
        c = ws2.cell(r2, ci, sh)
        c.font = hdr_font
        c.fill = hdr_fill
        c.alignment = center_al
        c.border = border_all
    r2 += 1
    for ss in all_m['section_subtotals']:
        ws2.cell(r2, 1, ss['section']).alignment = left_al
        ws2.cell(r2, 2, ss['worker_count']).alignment = center_al
        ws2.cell(r2, 3, ss['ot_worker_count']).alignment = center_al
        ws2.cell(r2, 4, ss['subtotal_ot_hours']).alignment = center_al
        ws2.cell(r2, 5, round(ss['subtotal_ot_amount'])).alignment = right_al
        for ci in range(1, 6):
            ws2.cell(r2, ci).border = border_all
        r2 += 1

    ws2.column_dimensions['A'].width = 6
    ws2.column_dimensions['B'].width = 10
    ws2.column_dimensions['C'].width = 26
    ws2.column_dimensions['D'].width = 18
    ws2.column_dimensions['E'].width = 14
    ws2.column_dimensions['F'].width = 10
    for mi in range(len(m_list)):
        ws2.column_dimensions[get_column_letter(7 + mi)].width = 14
    ws2.column_dimensions[get_column_letter(7 + len(m_list))].width = 18
    ws2.column_dimensions[get_column_letter(8 + len(m_list))].width = 18

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    fname = f"FairPoly_Monthly_OT_Subtotal_{single['ym']}.xlsx"
    return send_file(
        buf,
        as_attachment=True,
        download_name=fname,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )


# =====================================================================
# EXECUTIVE HR MONITORING DASHBOARD & 3-MONTH TOP 10 CLEAN WORKERS API
# =====================================================================

def _build_dashboard_summary():
    now_dt = bd_now()
    today_d = now_dt.date()
    today_str = today_d.strftime('%Y-%m-%d')
    weekday_bn = ['সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার', 'রবিবার']
    today_wd_bn = weekday_bn[today_d.weekday()]

    device_ip, device_port = get_zk_device_config()
    total_saved_punches, latest_saved_punch, total_saved_days = get_biometric_db_stats()
    pending_ids = _get_pending_transfer_ids()
    device_online = bool(device_att_cache.get('is_online', False))

    ho_cards = {'112', '113', '114', '116', '117', '118', '119', '121', '1421', '1502', '1599'}

    # Determine current month, previous month, and last 3 completed months
    cur_y, cur_m = today_d.year, today_d.month
    prev_m_dt = datetime(cur_y, cur_m, 1) - timedelta(days=1)
    prev_y, prev_m = prev_m_dt.year, prev_m_dt.month

    completed_3m = []
    ref_dt = datetime(cur_y, cur_m, 1)
    for _ in range(3):
        ref_dt = ref_dt - timedelta(days=1)
        completed_3m.append((ref_dt.year, ref_dt.month))
        ref_dt = datetime(ref_dt.year, ref_dt.month, 1)
    completed_3m.reverse()  # Chronological, e.g. [(2026,9), (2026,10), (2026,11)]

    # Earliest date we need punches for (start of 3-month window - 7 days padding)
    earliest_y, earliest_m = completed_3m[0]
    punch_start_d = datetime(earliest_y, earliest_m, 1).date() - timedelta(days=7)
    punch_end_d = today_d + timedelta(days=2)

    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        SELECT id, emp_id_en, name_en, name_bn, designation_en, designation_bn, section_en, grade, gross_salary,
               joining_date_en, joining_date_bn,
               worker_photo, nid_no, father_bn, father_en,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees ORDER BY CAST(emp_id_en AS INTEGER) ASC
    """)
    db_emps = cur.fetchall()

    # Load all biometric punches in window once
    punches_by_pin = {}
    recent_pin_counts = {}
    recent_pin_latest = {}
    recent_cutoff = (today_d - timedelta(days=14)).strftime('%Y-%m-%d')
    for pin, ptime, pdate in cur.execute("""
        SELECT emp_pin, punch_time, punch_date
        FROM biometric_punches
        WHERE punch_date >= ? AND punch_date <= ?
        ORDER BY punch_time ASC
    """, (punch_start_d.strftime('%Y-%m-%d'), punch_end_d.strftime('%Y-%m-%d'))).fetchall():
        pk = str(pin).strip()
        try:
            dt = datetime.strptime(ptime, '%Y-%m-%d %H:%M:%S')
        except Exception:
            continue
        if pk not in punches_by_pin:
            punches_by_pin[pk] = []
        punches_by_pin[pk].append(dt)
        if pdate and pdate >= recent_cutoff:
            recent_pin_counts[pk] = recent_pin_counts.get(pk, 0) + 1
            recent_pin_latest[pk] = ptime

    # Load all manual attendance once
    manual_by_emp = {}
    for mr in cur.execute("SELECT * FROM manual_attendance").fetchall():
        ek = str(mr['emp_id']).strip()
        if ek not in manual_by_emp:
            manual_by_emp[ek] = {}
        manual_by_emp[ek][mr['att_date']] = dict(mr)

    # Latest payroll snapshot
    payroll_snap = {
        'month': '',
        'employee_count': 0,
        'total_gross': 0.0,
        'total_net': 0.0,
        'total_ot_amount': 0.0,
        'total_deduction': 0.0,
        'total_payable': 0.0
    }
    try:
        pm_rows = cur.execute("""
            SELECT month_str, COUNT(*) as cnt,
                   COALESCE(SUM(gross), 0) as s_gross,
                   COALESCE(SUM(net_salary), 0) as s_net,
                   COALESCE(SUM(ot_amount), 0) as s_ot,
                   COALESCE(SUM(absent_deduction), 0) as s_ded
            FROM payroll_records
            GROUP BY month_str
        """).fetchall()
        if pm_rows:
            def _pm_sort_key(r):
                try:
                    return datetime.strptime(r['month_str'], '%B %Y')
                except Exception:
                    return datetime(2000, 1, 1)
            latest_pm = max(pm_rows, key=_pm_sort_key)
            payroll_snap = {
                'month': latest_pm['month_str'],
                'employee_count': int(latest_pm['cnt']),
                'total_gross': round(float(latest_pm['s_gross']), 2),
                'total_net': round(float(latest_pm['s_net']), 2),
                'total_ot_amount': round(float(latest_pm['s_ot']), 2),
                'total_deduction': round(float(latest_pm['s_ded']), 2),
                'total_payable': round(float(latest_pm['s_net']) + float(latest_pm['s_ot']), 2)
            }
    except Exception as e:
        print("Dashboard payroll snap error:", e)

    # Leave applications snapshot (Today On Leave, Pending, Upcoming)
    pending_leave_count = 0
    upcoming_leave_count = 0
    approved_apps_today = {}
    try:
        _ensure_leave_applications_table(conn)
        la_rows = cur.execute("""
            SELECT id, emp_db_id, emp_id_en, emp_name_bn, emp_name_en, section_en,
                   leave_type, from_date, to_date, days, reason, status
            FROM leave_applications
            WHERE status IN ('Approved', 'Pending')
        """).fetchall()
        for lar in la_rows:
            st_la = str(lar['status'] or '')
            fd = _parse_any_date(lar['from_date'])
            td_la = _parse_any_date(lar['to_date'] or lar['from_date'])
            if st_la == 'Pending':
                pending_leave_count += 1
            elif st_la == 'Approved' and fd:
                if not td_la or td_la < fd:
                    td_la = fd
                if fd <= today_d <= td_la:
                    approved_apps_today[str(lar['emp_id_en']).strip()] = dict(lar)
                elif fd > today_d:
                    upcoming_leave_count += 1
    except Exception as e:
        print("Dashboard leave apps snap error:", e)

    conn.close()

    # Prepare employee metadata + compliance alerts
    emp_cards_set = set()
    missing_photo_list = []
    missing_info_list = []
    sec_map = {}

    # 7-day trend dates (last 7 days ending today)
    hmap_dash = _get_active_holidays_map()
    today_hol_info = hmap_dash.get(today_d)
    upcoming_hols_dash = []
    for hd, hval in sorted(hmap_dash.items()):
        if hd >= today_d:
            upcoming_hols_dash.append({
                'date': hd.strftime('%Y-%m-%d'),
                'date_bn': _iso_to_bn_date(hd.strftime('%Y-%m-%d')),
                'title_bn': hval.get('title_bn', ''),
                'category': hval.get('category', 'govt'),
                'days_left': (hd - today_d).days
            })
            if len(upcoming_hols_dash) >= 5:
                break

    trend_dates = [today_d - timedelta(days=i) for i in range(6, -1, -1)]
    trend_map = {}
    for td in trend_dates:
        td_s = td.strftime('%Y-%m-%d')
        th = hmap_dash.get(td)
        trend_map[td_s] = {
            'date': td_s,
            'label_short': td.strftime('%d %b'),
            'weekday_bn': weekday_bn[td.weekday()],
            'is_friday': (td.weekday() == 4),
            'is_holiday': bool(th),
            'holiday_title': (th.get('title_bn') if th else ''),
            'present': 0,
            'late': 0,
            'absent': 0,
            'night_pending': 0,
            'ot_hours': 0.0,
            'punches': 0
        }

    # Today counters & lists
    today_present = 0
    today_late = 0
    today_absent = 0
    today_day_shift = 0
    today_night_shift = 0
    today_leave = 0
    today_leave_list = []
    today_leave_by_type = {'CL': 0, 'SL': 0, 'EL': 0, 'ML': 0}
    today_leave_seen = set()
    today_ot = 0.0
    today_punches = 0
    today_late_list = []
    today_absent_list = []

    # Current & prev month OT
    cur_month_str = datetime(cur_y, cur_m, 1).strftime('%B %Y')
    prev_month_str = datetime(prev_y, prev_m, 1).strftime('%B %Y')
    cur_ot_total_hrs = 0.0
    cur_ot_total_amt = 0.0
    cur_ot_workers = 0
    prev_ot_total_hrs = 0.0
    prev_ot_total_amt = 0.0
    prev_ot_workers = 0
    cur_month_ot_rank = []

    # 3-Month Clean-Image & Best Performers (Production + Factory Staff, strict Absent & Late penalty)
    ranked_3m = []
    month_bounds_cache = {}
    for y_i, m_i in set(completed_3m + [(cur_y, cur_m), (prev_y, prev_m)]):
        _, nd = calendar.monthrange(y_i, m_i)
        month_bounds_cache[(y_i, m_i)] = (
            datetime(y_i, m_i, 1).date() - timedelta(days=7),
            datetime(y_i, m_i, nd).date() + timedelta(days=7)
        )

    for row in db_emps:
        db_id = row['id']
        card = str(row['emp_id_en']).strip()
        emp_cards_set.add(card)
        name = row['name_en'] or row['name_bn'] or f"Employee {card}"
        name_bn = row['name_bn'] or name
        desig = row['designation_en'] or row['designation_bn'] or 'Worker'
        sec = (row['section_en'] or 'Production').strip()
        gross = float(row['gross_salary']) if row['gross_salary'] else 12500.0
        basic, ot_rate, is_exempt = _calc_worker_ot_rate(gross, sec, desig, card)
        has_photo = bool(row['worker_photo'] and len(str(row['worker_photo']).strip()) > 50)
        has_nid = bool(row['nid_no'] and len(str(row['nid_no']).strip()) >= 5)
        has_father = bool((row['father_bn'] and str(row['father_bn']).strip()) or (row['father_en'] and str(row['father_en']).strip()))

        if not has_photo:
            missing_photo_list.append({'db_id': db_id, 'emp_id': card, 'name': name, 'section': sec})
        if not has_nid or not has_father:
            missing_info_list.append({'db_id': db_id, 'emp_id': card, 'name': name, 'section': sec})

        if sec not in sec_map:
            sec_map[sec] = {
                'section': sec,
                'total_workers': 0,
                'today_present': 0,
                'today_late': 0,
                'today_absent': 0,
                'today_night': 0,
                'cur_month_ot_hours': 0.0,
                'cur_month_ot_amount': 0.0
            }
        sec_map[sec]['total_workers'] += 1

        is_ho = card in ho_cards or 'office' in sec.lower() or 'manager' in desig.lower() or 'executive' in desig.lower()
        ld = get_employee_leave_dates(
            row['leave_records'], row['leave_cl_taken'], row['leave_sl_taken'],
            row['leave_el_taken'], row['leave_start_date']
        )
        emp_pts = punches_by_pin.get(card, [])
        emp_man = manual_by_emp.get(card, {})

        # A) Evaluate last 7 days (including today!)
        wk_cache_7 = {}
        for td in trend_dates:
            td_s = td.strftime('%Y-%m-%d')
            res = evaluate_worker_day(
                card=card, cur_date=td, all_punches=emp_pts,
                section=sec, designation=desig, is_ho=is_ho,
                leave_dates=ld, week_cache=wk_cache_7,
                manual_rec=emp_man.get(td_s)
            )
            st_code = res['status']
            ot_h = 0.0 if is_exempt else float(res.get('ot_hours') or 0)
            tm = trend_map[td_s]
            tm['punches'] += int(res.get('day_punches') or 0)
            tm['ot_hours'] = round(tm['ot_hours'] + ot_h, 1)
            if st_code in ('Present', 'Late'):
                tm['present'] += 1
                if st_code == 'Late':
                    tm['late'] += 1
            elif st_code == 'Absent':
                tm['absent'] += 1
            elif st_code == 'NightPending':
                tm['night_pending'] += 1

            if td == today_d:
                today_punches += int(res.get('day_punches') or 0)
                today_ot = round(today_ot + ot_h, 1)
                if st_code in ('Present', 'Late'):
                    today_present += 1
                    sec_map[sec]['today_present'] += 1
                    if res['shift_type'] == 'Day':
                        today_day_shift += 1
                    elif res['shift_type'] == 'Night':
                        today_night_shift += 1
                        sec_map[sec]['today_night'] += 1
                    if st_code == 'Late':
                        today_late += 1
                        sec_map[sec]['today_late'] += 1
                        today_late_list.append({
                            'db_id': db_id, 'card_no': card, 'name': name,
                            'section': sec, 'in_time': res['in_time']
                        })
                elif st_code == 'NightPending':
                    today_night_shift += 1
                    sec_map[sec]['today_night'] += 1
                elif st_code == 'Leave':
                    today_leave += 1
                    if card not in today_leave_seen:
                        today_leave_seen.add(card)
                        app_info = approved_apps_today.get(card)
                        ltype_cur = (app_info['leave_type'] if app_info else ld.get(today_d, 'CL')) or 'CL'
                        ltype_cur = str(ltype_cur).upper()
                        for pt in ltype_cur.split('+'):
                            if pt in today_leave_by_type:
                                today_leave_by_type[pt] += 1
                        f_iso = app_info['from_date'] if app_info else today_str
                        t_iso = app_info['to_date'] if app_info else today_str
                        ret_d = (_parse_any_date(t_iso) or today_d) + timedelta(days=1)
                        if ret_d.weekday() == 4:
                            ret_d += timedelta(days=1)
                        today_leave_list.append({
                            'db_id': db_id,
                            'card_no': card,
                            'name': name,
                            'section': sec,
                            'leave_type': ltype_cur,
                            'from_date': f_iso,
                            'to_date': t_iso,
                            'return_date': ret_d.strftime('%Y-%m-%d'),
                            'days': int(app_info['days']) if app_info else 1,
                            'reason': (app_info['reason'] if app_info else '') or 'অনুমোদিত ছুটি',
                            'app_id': app_info['id'] if app_info else None
                        })
                elif st_code == 'Absent':
                    today_absent += 1
                    sec_map[sec]['today_absent'] += 1
                    today_absent_list.append({
                        'db_id': db_id, 'card_no': card, 'name': name, 'section': sec
                    })

                # Also include Approved leave_applications overlapping today (e.g. Friday or direct entry)
                if card in approved_apps_today and card not in today_leave_seen:
                    today_leave_seen.add(card)
                    today_leave += 1
                    app_info = approved_apps_today[card]
                    ltype_cur = str(app_info.get('leave_type') or 'CL').upper()
                    for pt in ltype_cur.split('+'):
                        if pt in today_leave_by_type:
                            today_leave_by_type[pt] += 1
                    f_iso = app_info.get('from_date') or today_str
                    t_iso = app_info.get('to_date') or f_iso
                    ret_d = (_parse_any_date(t_iso) or today_d) + timedelta(days=1)
                    if ret_d.weekday() == 4:
                        ret_d += timedelta(days=1)
                    today_leave_list.append({
                        'db_id': db_id,
                        'card_no': card,
                        'name': name,
                        'section': sec,
                        'leave_type': ltype_cur,
                        'from_date': f_iso,
                        'to_date': t_iso,
                        'return_date': ret_d.strftime('%Y-%m-%d'),
                        'days': int(app_info.get('days') or 1),
                        'reason': app_info.get('reason') or 'অনুমোদিত ছুটি',
                        'app_id': app_info.get('id')
                    })

        # B) Current month OT & Previous month OT
        for target_ym_tuple, is_cur in [((cur_y, cur_m), True), ((prev_y, prev_m), False)]:
            sd, ed = month_bounds_cache[target_ym_tuple]
            m_pts = [p for p in emp_pts if sd <= p.date() <= ed]
            if is_exempt:
                m_ot_h = 0.0
            else:
                st_m = calc_single_worker_month(
                    card, target_ym_tuple[0], target_ym_tuple[1], m_pts,
                    is_ho=is_ho, leave_dates=ld, section=sec, designation=desig,
                    manual_map=emp_man
                )
                m_ot_h = round(float(st_m['total_ot_hours'] or 0), 1)
            m_ot_tk = round(m_ot_h * ot_rate, 2)
            if is_cur:
                cur_ot_total_hrs = round(cur_ot_total_hrs + m_ot_h, 1)
                cur_ot_total_amt = round(cur_ot_total_amt + m_ot_tk, 2)
                sec_map[sec]['cur_month_ot_hours'] = round(sec_map[sec]['cur_month_ot_hours'] + m_ot_h, 1)
                sec_map[sec]['cur_month_ot_amount'] = round(sec_map[sec]['cur_month_ot_amount'] + m_ot_tk, 2)
                if m_ot_h > 0:
                    cur_ot_workers += 1
                    cur_month_ot_rank.append({
                        'db_id': db_id, 'card_no': card, 'name': name, 'section': sec,
                        'ot_hours': m_ot_h, 'ot_amount': m_ot_tk, 'ot_rate': ot_rate
                    })
            else:
                prev_ot_total_hrs = round(prev_ot_total_hrs + m_ot_h, 1)
                prev_ot_total_amt = round(prev_ot_total_amt + m_ot_tk, 2)
                if m_ot_h > 0:
                    prev_ot_workers += 1

        # C) Last 3 Completed Months Top 10 Clean-Image & Best Workers (Production + Factory Staff, strict Absent & Late penalty)
        if not is_ho:
            tot_p = tot_a = tot_late = tot_leave = tot_work_days = 0
            tot_ot_3m = 0.0
            active_months = 0
            for y3, m3 in completed_3m:
                sd3, ed3 = month_bounds_cache[(y3, m3)]
                m3_pts = [p for p in emp_pts if sd3 <= p.date() <= ed3]
                st3 = calc_single_worker_month(
                    card, y3, m3, m3_pts,
                    is_ho=False, leave_dates=ld, section=sec, designation=desig,
                    manual_map=emp_man
                )
                if st3['present_days'] > 0:
                    active_months += 1
                tot_p += st3['present_days']
                tot_a += st3['absent_days']
                tot_late += st3['late_days']
                tot_leave += st3['leave_days']
                tot_work_days += (st3['present_days'] + st3['absent_days'] + st3['leave_days'])
                if not is_exempt:
                    tot_ot_3m = round(tot_ot_3m + float(st3['total_ot_hours'] or 0), 1)

            # Must have worked in all 3 months to qualify for the 3-month Clean Image & Best Performer award
            if active_months == 3 and tot_work_days > 0:
                att_pct = (tot_p / tot_work_days) * 100.0
                ontime_pct = ((tot_p - tot_late) / max(tot_p, 1)) * 100.0

                # Strict 100-Point Rubric:
                # 1. Attendance Rate: 35 pts
                # 2. Strict Zero-Absent Clean Image: 25 pts (-5.0 pts per absent day!)
                # 3. Strict Punctuality / Zero-Late: 25 pts (-3.0 pts per late day!)
                # 4. Work Dedication & Consistency: 10 pts (Production: 5 duty + 5 OT; Factory staff OT-exempt: 10 duty consistency)
                # 5. Personal File Compliance: 5 pts (2.5 photo + 2.5 NID & father info)
                s_att = round((att_pct / 100.0) * 35.0, 2)
                s_absent_clean = round(max(0.0, 25.0 - tot_a * 5.0), 2)
                s_punctual = round(max(0.0, 25.0 - tot_late * 3.0), 2)
                if is_exempt:
                    s_dedication = round(min(10.0, (tot_p / 78.0) * 10.0), 2)
                else:
                    s_dedication = round(min(5.0, (tot_p / 78.0) * 5.0) + min(5.0, (tot_ot_3m / 90.0) * 5.0), 2)
                s_compliance = (2.5 if has_photo else 0.0) + (2.5 if (has_nid and has_father) else 0.0)
                total_score = round(s_att + s_absent_clean + s_punctual + s_dedication + s_compliance, 1)

                ranked_3m.append({
                    'db_id': db_id,
                    'card_no': card,
                    'name': name,
                    'name_bn': name_bn,
                    'designation': desig,
                    'section': sec,
                    'photo': row['worker_photo'] if has_photo else '',
                    'is_factory_staff': ('factory staff' in sec.lower()),
                    'present_days': tot_p,
                    'absent_days': tot_a,
                    'late_days': tot_late,
                    'leave_days': tot_leave,
                    'ot_hours': tot_ot_3m,
                    'att_pct': round(att_pct, 1),
                    'ontime_pct': round(ontime_pct, 1),
                    'score': total_score,
                    'breakdown': {
                        'attendance': s_att,
                        'zero_absent': s_absent_clean,
                        'punctuality': s_punctual,
                        'dedication': s_dedication,
                        'compliance': s_compliance
                    }
                })

    # Sort Top Clean-Image Workers: Highest Score -> Fewest Absents -> Fewest Lates -> Most Present -> Highest OT
    ranked_3m.sort(key=lambda x: (-x['score'], x['absent_days'], x['late_days'], -x['present_days'], -x['ot_hours']))
    for idx_r, item in enumerate(ranked_3m, 1):
        item['rank'] = idx_r

    cur_month_ot_rank.sort(key=lambda x: (-x['ot_hours'], -x['ot_amount']))

    # Unmatched biometric PINs punching recently (not found in employees table)
    unmatched_pins = []
    for pin_k, p_cnt in sorted(recent_pin_counts.items()):
        if pin_k not in emp_cards_set:
            unmatched_pins.append({
                'pin': pin_k,
                'punch_count': p_cnt,
                'latest_punch': fmt_dt_ampm(recent_pin_latest.get(pin_k, ''))
            })

    sec_order = ['Cartoon', 'Poly', 'Crochet', 'Jacquard', 'Production', 'Factory staff', 'Head Office']
    section_breakdown = sorted(
        sec_map.values(),
        key=lambda x: (sec_order.index(x['section']) if x['section'] in sec_order else 99, x['section'])
    )

    total_emps = len(db_emps)
    # Attendance % based on active day workers (excluding NightPending before 8 PM)
    denom_today = max(1, today_present + today_absent)
    att_pct_today = round((today_present / denom_today) * 100.0, 1)

    completed_3m_labels = [datetime(y, m, 1).strftime('%B %Y') for y, m in completed_3m]

    # Live Month-to-Date (MTD) earned salary up to today (reusing preloaded punches/manual/emps)
    live_mtd_snap = {}
    try:
        mtd_res = _calc_live_mtd_payroll(
            cur_y, cur_m, up_to_day=today_d.day, formula='bla_prorata',
            preloaded_punches=punches_by_pin, preloaded_manual=manual_by_emp, preloaded_emps=db_emps
        )
        live_mtd_snap = {
            'meta': mtd_res['meta'],
            'totals': mtd_res['totals'],
            'section_summary': mtd_res['section_summary']
        }
    except Exception as e:
        print("Dashboard live MTD payroll error:", e)

    return {
        'success': True,
        'meta': {
            'today_date': today_str,
            'today_weekday_bn': today_wd_bn,
            'now_time_ampm': fmt_ampm(now_dt),
            'current_month': cur_month_str,
            'prev_month': prev_month_str,
            'top10_months': completed_3m_labels,
            'top10_period_label': f"{datetime(completed_3m[0][0], completed_3m[0][1], 1).strftime('%b')} – {datetime(completed_3m[-1][0], completed_3m[-1][1], 1).strftime('%b %Y')}",
            'device_ip': device_ip,
            'device_port': device_port,
            'device_online': device_online,
            'latest_punch': fmt_dt_ampm(latest_saved_punch or device_att_cache.get('latest_punch')),
            'total_saved_punches': total_saved_punches,
            'total_saved_days': total_saved_days,
            'pending_transfer_ids': pending_ids,
            'last_auto_check': device_att_cache.get('last_auto_check'),
            'last_success_time': device_att_cache.get('last_success_time'),
            'last_cloud_push': device_att_cache.get('last_cloud_push'),
            'last_github_sync': device_att_cache.get('last_github_sync'),
            'is_cloud_render': bool(os.environ.get('RENDER'))
        },
        'workforce': {
            'total_employees': total_emps,
            'with_photo': total_emps - len(missing_photo_list),
            'missing_photo_count': len(missing_photo_list),
            'missing_info_count': len(missing_info_list)
        },
        'today_attendance': {
            'date': today_str,
            'is_friday': (today_d.weekday() == 4),
            'is_holiday': bool(today_hol_info),
            'holiday_title': (today_hol_info.get('title_bn') if today_hol_info else ''),
            'holiday_category': (today_hol_info.get('category') if today_hol_info else ''),
            'present_count': today_present,
            'late_count': today_late,
            'absent_count': today_absent,
            'day_shift_count': today_day_shift,
            'night_shift_count': today_night_shift,
            'leave_count': today_leave,
            'leave_by_type': today_leave_by_type,
            'leave_list': today_leave_list,
            'pending_leave_count': pending_leave_count,
            'upcoming_leave_count': upcoming_leave_count,
            'attendance_pct': att_pct_today,
            'today_ot_hours': today_ot,
            'total_punches': today_punches,
            'late_list': today_late_list[:15],
            'absent_list': today_absent_list[:20]
        },
        'holiday_overview': {
            'is_today_holiday': bool(today_hol_info),
            'today_holiday_title': (today_hol_info.get('title_bn') if today_hol_info else ''),
            'today_holiday_category': (today_hol_info.get('category') if today_hol_info else ''),
            'upcoming_holidays': upcoming_hols_dash,
            'total_year_holidays': sum(1 for d_k in hmap_dash.keys() if d_k.year == cur_y)
        },
        'leave_overview': {
            'on_leave_today': today_leave,
            'by_type': today_leave_by_type,
            'pending_count': pending_leave_count,
            'upcoming_count': upcoming_leave_count,
            'today_list': today_leave_list
        },
        'seven_day_trend': [trend_map[td.strftime('%Y-%m-%d')] for td in trend_dates],
        'ot_overview': {
            'current_month': {
                'month': cur_month_str,
                'total_ot_hours': cur_ot_total_hrs,
                'total_ot_amount': cur_ot_total_amt,
                'ot_worker_count': cur_ot_workers
            },
            'prev_month': {
                'month': prev_month_str,
                'total_ot_hours': prev_ot_total_hrs,
                'total_ot_amount': prev_ot_total_amt,
                'ot_worker_count': prev_ot_workers
            },
            'top_ot_workers_current': cur_month_ot_rank[:6]
        },
        'section_breakdown': section_breakdown,
        'payroll_overview': payroll_snap,
        'live_mtd_payroll': live_mtd_snap,
        'alerts': {
            'missing_photo': missing_photo_list,
            'missing_info': missing_info_list,
            'unmatched_pins': unmatched_pins,
            'pending_transfer_ids': pending_ids
        },
        'top_clean_workers_3m': {
            'period_months': completed_3m_labels,
            'eligible_count': len(ranked_3m),
            'rubric': {
                'attendance': 35,
                'zero_absent': 25,
                'absent_penalty_per_day': 5,
                'punctuality': 25,
                'late_penalty_per_day': 3,
                'dedication': 10,
                'compliance': 5
            },
            'ranked_workers': ranked_3m
        }
    }


@app.route('/api/dashboard-summary', methods=['GET'])
def api_dashboard_summary():
    try:
        return jsonify(_build_dashboard_summary())
    except Exception as e:
        print("Dashboard summary error:", e)
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/publish-to-online', methods=['POST'])
def api_publish_to_online():
    """Localhost-only 1-click button to sync local personal_files.db to GitHub so Render updates automatically."""
    ok, _, msg = _publish_db_to_github(sync_device_first=True)
    return jsonify({'success': ok, 'message': msg}), (200 if ok else 500)


# =====================================================================
# CUSTOM LEAVE FORM TEMPLATE CONFIG & EMPLOYEE LEAVE RECORD SAVE API
# =====================================================================

def _ensure_custom_templates_table(conn):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS app_custom_templates (
            template_key TEXT PRIMARY KEY,
            config_json TEXT,
            updated_at TEXT
        )
    """)

@app.route('/api/leave-form-template', methods=['GET', 'POST'])
def api_leave_form_template():
    conn = get_db()
    _ensure_custom_templates_table(conn)
    if request.method == 'GET':
        row = conn.execute(
            "SELECT config_json, updated_at FROM app_custom_templates WHERE template_key = 'leave_form_16'"
        ).fetchone()
        conn.close()
        cfg = {}
        if row and row['config_json']:
            try:
                cfg = json.loads(row['config_json'])
            except Exception:
                cfg = {}
        return jsonify({
            'success': True,
            'config': cfg,
            'updated_at': row['updated_at'] if row else None
        })

    data = request.get_json(silent=True) or {}
    if data.get('reset'):
        conn.execute("DELETE FROM app_custom_templates WHERE template_key = 'leave_form_16'")
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'config': {}, 'message': 'ছুটির ফরমটি সফলভাবে ডিফল্ট ডিজাইনে রিসেট করা হয়েছে!'})

    cfg = data.get('config') or {}
    now_str = bd_now().strftime('%Y-%m-%d %H:%M:%S')
    conn.execute("""
        INSERT INTO app_custom_templates (template_key, config_json, updated_at)
        VALUES ('leave_form_16', ?, ?)
        ON CONFLICT(template_key) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at
    """, (json.dumps(cfg, ensure_ascii=False), now_str))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'config': cfg, 'updated_at': now_str, 'message': 'কাস্টম ছুটির ফরম টেমপ্লেট সফলভাবে সংরক্ষিত হয়েছে!'})


@app.route('/api/leave-form/save-to-employee', methods=['POST'])
def api_leave_form_save_to_employee():
    """Save a Form 16 leave application as Approved (auto-syncing Form 08 Register & Attendance) or Pending."""
    data = request.get_json(silent=True) or {}
    emp_id = str(data.get('emp_id') or '').strip()
    leave_type = str(data.get('leave_type') or '').strip().upper()
    from_date = str(data.get('from_date') or '').strip()
    to_date = str(data.get('to_date') or from_date).strip()
    reason = str(data.get('reason') or '').strip()
    leave_address = str(data.get('leave_address') or '').strip()
    approver = str(data.get('approver') or 'ম্যানেজার (এইচ.আর)').strip()
    reject_reason = str(data.get('reject_reason') or '').strip()
    req_status = str(data.get('status') or 'Approved').strip().capitalize()
    if req_status not in ('Approved', 'Pending'):
        req_status = 'Approved'
    try:
        days_num = int(float(to_en_digits(str(data.get('days') or 0))))
    except Exception:
        days_num = 0

    if not emp_id or (not leave_type and not data.get('breakdown')) or not from_date:
        return jsonify({'success': False, 'message': 'অনুগ্রহ করে কর্মী, ছুটির ধরন (CL/SL/EL/ML) এবং শুরুর তারিখ নির্বাচন করুন।'}), 400

    res_payload, code = _create_leave_application_core(
        emp_id=emp_id,
        leave_type=leave_type,
        from_date=from_date,
        to_date=to_date,
        days_num=days_num,
        breakdown=data.get('breakdown'),
        reason=reason,
        leave_address=leave_address,
        status=req_status,
        approver=approver,
        reject_reason=reject_reason,
        source='form16'
    )
    return jsonify(res_payload), code


# =====================================================================
# BANGLADESH LABOUR ACT 2006 (SEC 115, 116, 117) LEAVE ENTITLEMENT ENGINE
# - CL (10) & SL (14): Reset every Jan 1; Pro-rata from joining date for mid-year new joiners
# - EL: 1 day per 18 working days (biometric if >=10 months data, else est. 26 days/month from join date)
# - EL Carry-Forward: Unused EL from previous year rolls into next year (Cap: 40 Workers / 60 Staff)
# - Editable Year Start Date & optional manual EL carry-forward override per employee/year
# =====================================================================

def _ensure_leave_settings_table(conn):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS employee_leave_settings (
            emp_id TEXT NOT NULL,
            reg_year INTEGER NOT NULL,
            year_start_date TEXT,
            prev_el_override REAL,
            updated_at TEXT,
            PRIMARY KEY (emp_id, reg_year)
        )
    """)

def _parse_any_date(raw_str):
    if not raw_str:
        return None
    s = str(raw_str).strip()
    # Convert Bengali digits to English
    bn_map = str.maketrans('০১২৩৪৫৬৭৮৯', '0123456789')
    s = s.translate(bn_map)
    s = re.sub(r'[^\d./\-]', '', s)
    if not s:
        return None
    parts = [p for p in re.split(r'[./\-]', s) if p]
    if len(parts) != 3:
        return None
    try:
        nums = [int(p) for p in parts]
        if nums[0] > 1900:  # YYYY-MM-DD
            y, m, d = nums[0], nums[1], nums[2]
        else:  # DD-MM-YYYY or DD-MM-YY
            d, m, y = nums[0], nums[1], nums[2]
            if y < 100:
                y = 2000 + y if y <= 50 else 1900 + y
        return date(y, m, d)
    except Exception:
        return None

def _is_staff_for_el_cap(section='', designation=''):
    sec_l = str(section or '').lower()
    des_l = str(designation or '').lower()
    if 'head office' in sec_l or 'factory staff' in sec_l or 'office' in sec_l or 'staff' in sec_l:
        return True
    staff_kw = ['manager', 'executive', 'officer', 'incharge', 'in-charge', 'supervisor', 'apm', 'director', 'account', 'admin', 'hr', 'security', 'driver', 'store', 'clerk', 'staff', 'ম্যানেজার', 'অফিসার', 'সুপারভাইজার', 'ইনচার্জ', 'স্টাফ']
    return any(k in des_l for k in staff_kw)

def _extract_leave_entries_by_year(leave_records_raw, legacy_cl=0, legacy_sl=0, legacy_el=0, legacy_date_str='', default_year=None):
    """Parse employee leave_records JSON into per-year taken CL/SL/EL sums and entry list."""
    by_year = {}
    parsed_entries = []
    if leave_records_raw:
        try:
            arr = json.loads(leave_records_raw)
            if isinstance(arr, list):
                for item in arr:
                    if not isinstance(item, dict):
                        continue
                    ltype = str(item.get('type') or '').strip().upper()
                    days = float(item.get('days') or 0)
                    start_raw = item.get('startIso') or item.get('start') or item.get('dateBn') or ''
                    dt = _parse_any_date(start_raw)
                    yr = dt.year if dt else (default_year or bd_now().year)
                    if yr not in by_year:
                        by_year[yr] = {'CL': 0.0, 'SL': 0.0, 'EL': 0.0, 'ML': 0.0}
                    bd = item.get('breakdown')
                    if isinstance(bd, dict) and bd:
                        for bk, bv in bd.items():
                            bku = str(bk).strip().upper()
                            if bku in by_year[yr]:
                                try:
                                    by_year[yr][bku] += float(to_en_digits(str(bv or 0)))
                                except Exception:
                                    pass
                    elif ltype in by_year[yr]:
                        by_year[yr][ltype] += days
                    parsed_entries.append({
                        'year': yr,
                        'type': ltype,
                        'days': days,
                        'start_iso': dt.strftime('%Y-%m-%d') if dt else '',
                        'raw': item
                    })
        except Exception:
            pass

    if not parsed_entries and (legacy_cl or legacy_sl or legacy_el):
        dt_leg = _parse_any_date(legacy_date_str)
        yr = dt_leg.year if dt_leg else (default_year or bd_now().year)
        by_year[yr] = {
            'CL': float(legacy_cl or 0),
            'SL': float(legacy_sl or 0),
            'EL': float(legacy_el or 0),
            'ML': 0.0
        }
    return by_year

def calculate_employee_leave_entitlement(emp_row, target_year, custom_year_start=None, prev_el_override=None, conn=None):
    """
    Calculate Bangladesh Labour Act 2006 (Sec 115, 116, 117) leave entitlement for an employee in target_year.
    """
    today_d = bd_now().date()
    card = str(emp_row['emp_id_en'] or '').strip()
    sec = str(emp_row['section_en'] or emp_row['section_bn'] or '').strip()
    desig = str(emp_row['designation_en'] or emp_row['designation_bn'] or '').strip()
    join_raw = emp_row['joining_date_en'] or emp_row['joining_date_bn'] or ''
    join_d = _parse_any_date(join_raw)

    is_staff = _is_staff_for_el_cap(sec, desig)
    el_cap = 60 if is_staff else 40

    # Editable Year Start Date (default Jan 1 of target_year)
    default_start = date(target_year, 1, 1)
    year_start_d = _parse_any_date(custom_year_start) if custom_year_start else default_start
    if not year_start_d:
        year_start_d = default_start
    year_end_d = date(target_year, 12, 31)
    days_in_target_year = 366 if calendar.isleap(target_year) else 365

    # Parse historical taken leaves per year
    taken_by_year = _extract_leave_entries_by_year(
        emp_row['leave_records'],
        emp_row['leave_cl_taken'],
        emp_row['leave_sl_taken'],
        emp_row['leave_el_taken'],
        emp_row['leave_start_date'],
        default_year=target_year
    )

    # 1. Casual Leave (CL: 10) & Sick Leave (SL: 14) -> Reset every Jan 1; Pro-rata for new mid-year joiners
    is_new_joiner_in_year = False
    pro_rata_days = days_in_target_year
    if join_d and join_d > year_end_d:
        cl_entitled = 0
        sl_entitled = 0
        is_new_joiner_in_year = True
        pro_rata_days = 0
    elif join_d and join_d > year_start_d and join_d <= year_end_d:
        # Joined mid-year during target_year -> Pro-rata from joining date to Dec 31!
        is_new_joiner_in_year = True
        pro_rata_days = max(1, (year_end_d - join_d).days + 1)
        cl_entitled = min(10, max(0, int(round(10.0 * pro_rata_days / days_in_target_year))))
        sl_entitled = min(14, max(0, int(round(14.0 * pro_rata_days / days_in_target_year))))
    else:
        cl_entitled = 10
        sl_entitled = 14

    # 2. Earned Leave (EL: 1 day per 18 working days, carry forward unused EL across years, capped at 40/60)
    # Query biometric distinct punch days per year for this employee (only used if >= 10 months of data exist in that year)
    bio_days_by_year = {}
    bio_months_by_year = {}
    if conn and card:
        try:
            for r in conn.execute("""
                SELECT substr(punch_date, 1, 4) as yr,
                       COUNT(DISTINCT punch_date) as p_days,
                       COUNT(DISTINCT substr(punch_date, 1, 7)) as p_months
                FROM biometric_punches
                WHERE emp_pin = ?
                GROUP BY yr
            """, (card,)).fetchall():
                if r[0] and r[0].isdigit():
                    y_int = int(r[0])
                    bio_days_by_year[y_int] = int(r[1] or 0)
                    bio_months_by_year[y_int] = int(r[2] or 0)
        except Exception:
            pass

    # Service duration as of target_year end (or today if target_year == current year)
    ref_service_d = min(today_d, year_end_d) if target_year == today_d.year else year_end_d
    service_days = (ref_service_d - join_d).days if (join_d and ref_service_d >= join_d) else 0
    completed_one_year = (join_d is not None and service_days >= 365)

    el_prev_carry = 0
    el_newly_earned = 0
    el_working_days_used = 0
    el_calc_source = 'নতুন কর্মী (১ বছর পূর্ণ হয়নি)'
    el_history_breakdown = []

    if join_d is None:
        # No joining date recorded -> fallback standard 17 days (312 / 18)
        el_newly_earned = 17
        el_working_days_used = 312
        el_calc_source = 'যোগদানের তারিখ নেই (ডিফল্ট ৩১২ কর্মদিবস ÷ ১৮)'
    elif not completed_one_year:
        el_prev_carry = 0
        el_newly_earned = 0
        el_working_days_used = 0
        el_calc_source = f'নতুন কর্মী (চাকরির মেয়াদ {max(0, service_days)} দিন — ১ বছর পূর্ণ হলে EL যুক্ত হবে)'
    else:
        # Simulate year-by-year from joining_year up to target_year!
        # In year y: working days in year y earn EL credited on Jan 1 of year y+1.
        running_opening_el = 0
        for sim_y in range(join_d.year, target_year):
            y_start = max(join_d, date(sim_y, 1, 1))
            y_end = date(sim_y, 12, 31)
            active_cal_days = max(0, (y_end - y_start).days + 1)

            # Check if full biometric data (>=10 months) exists for sim_y, else estimate 26 working days/month
            if bio_months_by_year.get(sim_y, 0) >= 10:
                w_days = bio_days_by_year.get(sim_y, 0)
                src_lbl = f'বায়োমেট্রিক হাজিরা ({sim_y})'
            else:
                # 26 working days per month (max 312 for a full 12-month year)
                est_months = active_cal_days / 30.4375
                w_days = min(312, int(round(est_months * 26.0)))
                src_lbl = f'আনুমানিক কর্মদিবস ({sim_y}: ২৬ দিন/মাস)'

            earned_next = int(w_days // 18)
            taken_in_sim = int(round(taken_by_year.get(sim_y, {}).get('EL', 0)))
            closing_unused = max(0, running_opening_el - taken_in_sim)
            next_opening = min(el_cap, closing_unused + earned_next)

            el_history_breakdown.append({
                'year': sim_y,
                'working_days': w_days,
                'earned_el': earned_next,
                'taken_el': taken_in_sim,
                'carry_out': closing_unused,
                'next_year_opening': next_opening,
                'source': src_lbl
            })

            if sim_y == target_year - 1:
                el_prev_carry = closing_unused
                el_newly_earned = earned_next
                el_working_days_used = w_days
                el_calc_source = f'{src_lbl}: {w_days} কর্মদিবস ÷ ১৮ = {earned_next} দিন'

            running_opening_el = next_opening

    # Apply manual previous-year EL carry-forward override if HR saved one for this year
    manual_override_used = False
    if prev_el_override is not None and str(prev_el_override).strip() != '':
        try:
            el_prev_carry = max(0, int(round(float(prev_el_override))))
            manual_override_used = True
        except Exception:
            pass

    raw_el_total = el_prev_carry + el_newly_earned
    el_entitled = min(el_cap, raw_el_total)
    el_capped = (raw_el_total > el_cap)

    # Taken leaves specifically in target_year
    yr_taken = taken_by_year.get(target_year, {'CL': 0.0, 'SL': 0.0, 'EL': 0.0, 'ML': 0.0})
    cl_taken_yr = int(round(yr_taken.get('CL', 0)))
    sl_taken_yr = int(round(yr_taken.get('SL', 0)))
    el_taken_yr = int(round(yr_taken.get('EL', 0)))

    # Effective opening label date (if mid-year joiner & no custom year_start override, show joining date)
    effective_open_d = join_d if (is_new_joiner_in_year and not custom_year_start and join_d) else year_start_d

    return {
        'emp_id': card,
        'year': target_year,
        'year_start_iso': year_start_d.strftime('%Y-%m-%d'),
        'effective_open_iso': effective_open_d.strftime('%Y-%m-%d'),
        'joining_date_iso': join_d.strftime('%Y-%m-%d') if join_d else '',
        'is_staff': is_staff,
        'category_bn': 'অফিস / ফ্যাক্টরি স্টাফ' if is_staff else 'কারখানার শ্রমিক',
        'el_cap': el_cap,
        'is_new_joiner_in_year': is_new_joiner_in_year,
        'pro_rata_days': pro_rata_days,
        'completed_one_year': completed_one_year,
        'service_days': service_days,
        'cl_entitled': cl_entitled,
        'sl_entitled': sl_entitled,
        'el_prev_carry': el_prev_carry,
        'el_newly_earned': el_newly_earned,
        'el_raw_total': raw_el_total,
        'el_entitled': el_entitled,
        'el_capped': el_capped,
        'el_working_days_used': el_working_days_used,
        'el_calc_source': el_calc_source,
        'manual_override_used': manual_override_used,
        'cl_taken_year': cl_taken_yr,
        'sl_taken_year': sl_taken_yr,
        'el_taken_year': el_taken_yr,
        'cl_balance': max(0, cl_entitled - cl_taken_yr),
        'sl_balance': max(0, sl_entitled - sl_taken_yr),
        'el_balance': max(0, el_entitled - el_taken_yr),
        'el_history': el_history_breakdown
    }


@app.route('/api/employee-leave-entitlement', methods=['GET'])
def api_employee_leave_entitlement():
    emp_id = request.args.get('emp_id', '').strip()
    try:
        target_year = int(request.args.get('year') or bd_now().year)
    except Exception:
        target_year = bd_now().year
    req_year_start = request.args.get('year_start', '').strip()
    req_prev_el = request.args.get('prev_el_override', '').strip()

    if not emp_id:
        return jsonify({'success': False, 'error': 'emp_id required'}), 400

    conn = get_db()
    _ensure_leave_settings_table(conn)
    row = conn.execute("""
        SELECT id, emp_id_en, name_bn, name_en, designation_en, designation_bn,
               section_en, section_bn, joining_date_en, joining_date_bn,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees
        WHERE emp_id_en = ? OR CAST(id AS TEXT) = ?
    """, (emp_id, emp_id)).fetchone()

    if not row:
        conn.close()
        return jsonify({'success': False, 'error': 'কর্মী পাওয়া যায়নি'}), 404

    card = str(row['emp_id_en']).strip()
    saved = conn.execute(
        "SELECT year_start_date, prev_el_override FROM employee_leave_settings WHERE emp_id = ? AND reg_year = ?",
        (card, target_year)
    ).fetchone()

    use_year_start = req_year_start or (saved['year_start_date'] if saved and saved['year_start_date'] else '')
    use_prev_el = req_prev_el if req_prev_el != '' else (saved['prev_el_override'] if saved and saved['prev_el_override'] is not None else None)

    calc = calculate_employee_leave_entitlement(
        row, target_year,
        custom_year_start=use_year_start,
        prev_el_override=use_prev_el,
        conn=conn
    )
    conn.close()
    return jsonify({
        'success': True,
        'saved_year_start': saved['year_start_date'] if saved else '',
        'saved_prev_el_override': saved['prev_el_override'] if saved else None,
        'entitlement': calc
    })


@app.route('/api/employee-leave-entitlement/settings', methods=['POST'])
def api_save_employee_leave_settings():
    data = request.get_json(silent=True) or {}
    emp_id = str(data.get('emp_id') or '').strip()
    try:
        reg_year = int(data.get('year') or bd_now().year)
    except Exception:
        reg_year = bd_now().year
    year_start_date = str(data.get('year_start_date') or '').strip()
    prev_el_raw = data.get('prev_el_override')
    prev_el_val = None
    if prev_el_raw is not None and str(prev_el_raw).strip() != '':
        try:
            prev_el_val = float(prev_el_raw)
        except Exception:
            prev_el_val = None

    if not emp_id:
        return jsonify({'success': False, 'message': 'কর্মীর আইডি পাওয়া যায়নি।'}), 400

    conn = get_db()
    _ensure_leave_settings_table(conn)
    if data.get('reset'):
        conn.execute("DELETE FROM employee_leave_settings WHERE emp_id = ? AND reg_year = ?", (emp_id, reg_year))
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': f'{reg_year} সালের কাস্টম ছুটির সেটিংস রিসেট করা হয়েছে!'})

    now_str = bd_now().strftime('%Y-%m-%d %H:%M:%S')
    conn.execute("""
        INSERT INTO employee_leave_settings (emp_id, reg_year, year_start_date, prev_el_override, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(emp_id, reg_year) DO UPDATE SET
            year_start_date = excluded.year_start_date,
            prev_el_override = excluded.prev_el_override,
            updated_at = excluded.updated_at
    """, (emp_id, reg_year, year_start_date or None, prev_el_val, now_str))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': f'✅ {reg_year} সালের প্রথম দিন ও অর্জিত ছুটির সেটিংস সংরক্ষিত হয়েছে!'})


# =====================================================================
# CENTRALIZED LEAVE MANAGEMENT SYSTEM (Dual Workflow: Direct Approve + Pending Queue)
# Auto-syncs Form 16 <-> Leave Management <-> Form 08 Leave Register <-> Attendance <-> Dashboard
# =====================================================================

_BN_DIGIT_MAP = str.maketrans('0123456789', '০১২৩৪৫৬৭৮৯')

def _to_bn_digits(val):
    return str(val).translate(_BN_DIGIT_MAP)

def _safe_int_bn(val, default=0):
    try:
        s = to_en_digits(str(val or '').strip())
        if not s:
            return default
        return int(float(s))
    except Exception:
        return default

def _iso_to_bn_date(iso_str):
    dt = _parse_any_date(iso_str)
    if not dt:
        return _to_bn_digits(iso_str or '')
    return _to_bn_digits(dt.strftime('%d.%m.%Y'))

def _format_leave_date_range_bn(from_iso, to_iso):
    if not to_iso or to_iso == from_iso:
        return _iso_to_bn_date(from_iso)
    return f"{_iso_to_bn_date(from_iso)} - {_iso_to_bn_date(to_iso)}"

def _normalize_leave_breakdown(leave_type_raw, days_num=0, breakdown_raw=None):
    """
    Normalize single or combined leave types (e.g. CL + EL together) into:
    (canonical_type_str, clean_breakdown_dict, total_days)
    Example: {'CL': 2, 'EL': 3} -> ('CL+EL', {'CL': 2, 'EL': 3}, 5)
    """
    order = ['CL', 'SL', 'EL', 'ML']
    bd_clean = {}
    if isinstance(breakdown_raw, str) and breakdown_raw.strip():
        try:
            breakdown_raw = json.loads(breakdown_raw)
        except Exception:
            breakdown_raw = None
    if isinstance(breakdown_raw, dict):
        for k in order:
            v = _safe_int_bn(breakdown_raw.get(k) or breakdown_raw.get(k.lower()), 0)
            if v > 0:
                bd_clean[k] = v

    if bd_clean:
        canon_type = '+'.join([k for k in order if k in bd_clean])
        tot = sum(bd_clean.values())
        return canon_type, bd_clean, tot

    # Fallback: parse leave_type_raw like 'CL', 'CL+EL', 'CL,EL'
    raw_tokens = [t.strip().upper() for t in re.split(r'[+,/&\s]+', str(leave_type_raw or '')) if t.strip()]
    valid_tokens = [k for k in order if k in raw_tokens]
    if not valid_tokens:
        valid_tokens = ['CL']
    tot = max(1, _safe_int_bn(days_num, 1))
    if len(valid_tokens) == 1:
        bd_clean = {valid_tokens[0]: tot}
    else:
        # Even split fallback if no explicit breakdown numbers provided
        base = tot // len(valid_tokens)
        rem = tot % len(valid_tokens)
        for idx, k in enumerate(valid_tokens):
            d_part = base + (1 if idx < rem else 0)
            if d_part > 0:
                bd_clean[k] = d_part
        if not bd_clean:
            bd_clean = {valid_tokens[0]: tot}
    canon_type = '+'.join([k for k in order if k in bd_clean])
    return canon_type, bd_clean, sum(bd_clean.values())

def _format_breakdown_bn(breakdown_dict):
    if not isinstance(breakdown_dict, dict) or not breakdown_dict:
        return ''
    parts = [f"{k}: {_to_bn_digits(v)} দিন" for k, v in breakdown_dict.items() if v]
    return ' + '.join(parts)

def _ensure_leave_applications_table(conn):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS leave_applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            emp_db_id INTEGER,
            emp_id_en TEXT NOT NULL,
            emp_name_bn TEXT,
            emp_name_en TEXT,
            section_en TEXT,
            designation_bn TEXT,
            leave_type TEXT NOT NULL,
            breakdown_json TEXT DEFAULT '',
            from_date TEXT NOT NULL,
            to_date TEXT NOT NULL,
            days INTEGER NOT NULL,
            reason TEXT DEFAULT '',
            leave_address TEXT DEFAULT '',
            status TEXT DEFAULT 'Approved',
            approver TEXT DEFAULT 'ম্যানেজার (এইচ.আর)',
            reject_reason TEXT DEFAULT '',
            source TEXT DEFAULT 'form16',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            decided_at TEXT
        )
    """)
    cols = [r[1] for r in conn.execute("PRAGMA table_info(leave_applications)").fetchall()]
    if 'breakdown_json' not in cols:
        try:
            conn.execute("ALTER TABLE leave_applications ADD COLUMN breakdown_json TEXT DEFAULT ''")
        except Exception:
            pass

def _sync_leave_app_to_employee(conn, emp_row, app_dict, action='add'):
    """
    Bidirectionally sync an Approved leave application into employees.leave_records
    (used by Form 08 Leave Register, Form 16 Balance, Daily Attendance, Payroll, and Dashboard).
    When action='remove' (Cancel/Reject/Delete), cleanly removes it and recalculates taken totals.
    """
    recs = []
    if emp_row['leave_records']:
        try:
            parsed = json.loads(emp_row['leave_records'])
            if isinstance(parsed, list):
                recs = [r for r in parsed if isinstance(r, dict)]
        except Exception:
            recs = []

    app_id = app_dict.get('id')
    ltype_raw = str(app_dict.get('leave_type') or 'CL').strip().upper()
    from_iso = str(app_dict.get('from_date') or '').strip()
    to_iso = str(app_dict.get('to_date') or from_iso).strip()
    days_raw = max(1, _safe_int_bn(app_dict.get('days'), 1))
    bd_raw = app_dict.get('breakdown') if 'breakdown' in app_dict else app_dict.get('breakdown_json')
    ltype, bd_clean, days_num = _normalize_leave_breakdown(ltype_raw, days_raw, bd_raw)
    reason = str(app_dict.get('reason') or '').strip() or 'ছুটি মঞ্জুর'
    approver = str(app_dict.get('approver') or 'ম্যানেজার (এইচ.আর)').strip()
    date_bn = _format_leave_date_range_bn(from_iso, to_iso)

    def _matches(r):
        if app_id is not None and (r.get('app_id') == app_id or str(r.get('id')) == f"la_{app_id}"):
            return True
        r_start = r.get('startIso') or r.get('start') or ''
        r_end = r.get('endIso') or r.get('end') or r_start
        r_type = str(r.get('type') or '').strip().upper()
        return (r_start == from_iso and r_end == to_iso and r_type == ltype)

    if action == 'add':
        entry = {
            'id': f"la_{app_id}" if app_id is not None else int(datetime.now().timestamp() * 1000),
            'app_id': app_id,
            'type': ltype,
            'breakdown': bd_clean,
            'days': days_num,
            'startIso': from_iso,
            'endIso': to_iso,
            'start': from_iso,
            'end': to_iso,
            'dateBn': date_bn,
            'reason': reason,
            'approver': approver,
            'source': app_dict.get('source') or 'form16'
        }
        replaced = False
        for i, r in enumerate(recs):
            if _matches(r):
                recs[i] = entry
                replaced = True
                break
        if not replaced:
            recs.append(entry)
    elif action == 'remove':
        recs = [r for r in recs if not _matches(r)]

    # Sort entries chronologically by startIso
    recs.sort(key=lambda r: str(r.get('startIso') or r.get('start') or ''))

    # Recalculate current-year CL/SL/EL taken cleanly from leave_records (supports combined CL+EL breakdown!)
    cur_yr = bd_now().year
    cl_t = 0
    sl_t = 0
    el_t = 0
    for r in recs:
        rt = str(r.get('type') or '').strip().upper()
        rd = _safe_int_bn(r.get('days'), 0)
        sdt = _parse_any_date(r.get('startIso') or r.get('start') or r.get('dateBn') or '')
        if sdt and sdt.year != cur_yr:
            continue
        rbd = r.get('breakdown')
        if isinstance(rbd, dict) and rbd:
            cl_t += _safe_int_bn(rbd.get('CL'), 0)
            sl_t += _safe_int_bn(rbd.get('SL'), 0)
            el_t += _safe_int_bn(rbd.get('EL'), 0)
        elif rt == 'CL':
            cl_t += rd
        elif rt == 'SL':
            sl_t += rd
        elif rt == 'EL':
            el_t += rd

    last_start = recs[-1].get('startIso') or recs[-1].get('start') or '' if recs else ''
    last_end = recs[-1].get('endIso') or recs[-1].get('end') or '' if recs else ''
    last_reason = recs[-1].get('reason') or '' if recs else ''

    conn.execute("""
        UPDATE employees
        SET leave_records = ?, leave_cl_taken = ?, leave_sl_taken = ?, leave_el_taken = ?,
            leave_start_date = ?, leave_end_date = ?, leave_reason = ?
        WHERE id = ?
    """, (
        json.dumps(recs, ensure_ascii=False),
        str(cl_t), str(sl_t), str(el_t),
        last_start, last_end, last_reason,
        emp_row['id']
    ))
    return recs, cl_t, sl_t, el_t


def _create_leave_application_core(emp_id, leave_type, from_date, to_date, days_num=0,
                                   reason='', leave_address='', status='Approved',
                                   approver='ম্যানেজার (এইচ.আর)', reject_reason='', source='leave_hub',
                                   breakdown=None):
    d1 = _parse_any_date(from_date)
    d2 = _parse_any_date(to_date or from_date)
    if not d1:
        return {'success': False, 'message': 'সঠিক শুরুর তারিখ দিন (YYYY-MM-DD)।'}, 400
    if not d2 or d2 < d1:
        d2 = d1
    from_iso = d1.strftime('%Y-%m-%d')
    to_iso = d2.strftime('%Y-%m-%d')
    if days_num <= 0:
        days_num = max(1, (d2 - d1).days + 1)

    leave_type, bd_clean, days_num = _normalize_leave_breakdown(leave_type, days_num, breakdown)
    bd_json = json.dumps(bd_clean, ensure_ascii=False)

    conn = get_db()
    _ensure_leave_applications_table(conn)
    _ensure_leave_settings_table(conn)
    emp_row = conn.execute("""
        SELECT id, emp_id_en, emp_id_bn, name_bn, name_en, section_en, section_bn,
               designation_en, designation_bn, joining_date_en, joining_date_bn,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees
        WHERE emp_id_en = ? OR CAST(id AS TEXT) = ?
    """, (emp_id, emp_id)).fetchone()

    if not emp_row:
        conn.close()
        return {'success': False, 'message': 'ডাটাবেজে কর্মী পাওয়া যায়নি।'}, 404

    # Prevent duplicate active application on identical employee + type + date range
    existing = conn.execute("""
        SELECT id, status FROM leave_applications
        WHERE emp_id_en = ? AND leave_type = ? AND from_date = ? AND to_date = ? AND status IN ('Approved', 'Pending')
        LIMIT 1
    """, (emp_row['emp_id_en'], leave_type, from_iso, to_iso)).fetchone()

    now_str = bd_now().strftime('%Y-%m-%d %H:%M:%S')
    decided_at = now_str if status == 'Approved' else None

    if existing:
        app_id = existing['id']
        conn.execute("""
            UPDATE leave_applications
            SET days = ?, breakdown_json = ?, reason = ?, leave_address = ?, status = ?, approver = ?,
                reject_reason = ?, decided_at = COALESCE(?, decided_at)
            WHERE id = ?
        """, (days_num, bd_json, reason, leave_address, status, approver, reject_reason, decided_at, app_id))
    else:
        cur = conn.execute("""
            INSERT INTO leave_applications (
                emp_db_id, emp_id_en, emp_name_bn, emp_name_en, section_en, designation_bn,
                leave_type, breakdown_json, from_date, to_date, days, reason, leave_address,
                status, approver, reject_reason, source, created_at, decided_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            emp_row['id'], emp_row['emp_id_en'], emp_row['name_bn'], emp_row['name_en'],
            emp_row['section_en'] or emp_row['section_bn'] or '',
            emp_row['designation_bn'] or emp_row['designation_en'] or '',
            leave_type, bd_json, from_iso, to_iso, days_num, reason, leave_address,
            status, approver, reject_reason, source, now_str, decided_at
        ))
        app_id = cur.lastrowid

    app_dict = {
        'id': app_id,
        'leave_type': leave_type,
        'breakdown': bd_clean,
        'from_date': from_iso,
        'to_date': to_iso,
        'days': days_num,
        'reason': reason,
        'approver': approver,
        'source': source
    }

    recs = None
    cl_t = _safe_int_bn(emp_row['leave_cl_taken'], 0)
    sl_t = _safe_int_bn(emp_row['leave_sl_taken'], 0)
    el_t = _safe_int_bn(emp_row['leave_el_taken'], 0)

    if status == 'Approved':
        recs, cl_t, sl_t, el_t = _sync_leave_app_to_employee(conn, emp_row, app_dict, action='add')

    conn.commit()

    # Re-fetch updated employee row for live BLA 2006 entitlement response
    emp_updated = conn.execute("""
        SELECT id, emp_id_en, name_bn, name_en, section_en, section_bn,
               designation_en, designation_bn, joining_date_en, joining_date_bn,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees WHERE id = ?
    """, (emp_row['id'],)).fetchone()
    target_yr = d1.year
    srow = conn.execute(
        "SELECT year_start_date, prev_el_override FROM employee_leave_settings WHERE emp_id = ? AND reg_year = ?",
        (emp_updated['emp_id_en'], target_yr)
    ).fetchone()
    ent = calculate_employee_leave_entitlement(
        emp_updated, target_yr,
        custom_year_start=(srow['year_start_date'] if srow else None),
        prev_el_override=(srow['prev_el_override'] if srow else None),
        conn=conn
    )
    conn.close()

    emp_name = emp_row['name_bn'] or emp_row['name_en'] or emp_id
    bd_disp = _format_breakdown_bn(bd_clean) if len(bd_clean) > 1 else f"{leave_type} ({_to_bn_digits(days_num)} দিন)"
    if status == 'Approved':
        msg = f'✅ {emp_name}-এর {bd_disp} ছুটি ({_format_leave_date_range_bn(from_iso, to_iso)}) অনুমোদিত হয়ে অটোমেটিক ছুটি রেজিস্টার (ফর্ম ০৮), হাজিরা ও ড্যাশবোর্ডে যোগ হয়েছে!'
    else:
        msg = f'⏳ {emp_name}-এর {bd_disp} ছুটির আবেদন ({_format_leave_date_range_bn(from_iso, to_iso)}) পেন্ডিং তালিকায় জমা হয়েছে। লিভ ম্যানেজমেন্ট থেকে অনুমোদন করলেই রেজিস্টারে যোগ হবে।'

    return {
        'success': True,
        'app_id': app_id,
        'status': status,
        'leave_type': leave_type,
        'breakdown': bd_clean,
        'emp_db_id': emp_row['id'],
        'emp_id_en': emp_row['emp_id_en'],
        'leave_records': recs,
        'leave_cl_taken': cl_t,
        'leave_sl_taken': sl_t,
        'leave_el_taken': el_t,
        'entitlement': ent,
        'message': msg
    }, 200


@app.route('/api/leave-management/summary', methods=['GET'])
def api_leave_management_summary():
    """Return full Leave Management Hub data: On Leave Today, Pending Queue, Upcoming, and History."""
    today_d = bd_now().date()
    ref_date_str = str(request.args.get('date') or '').strip()
    ref_d = _parse_any_date(ref_date_str) or today_d
    ref_iso = ref_d.strftime('%Y-%m-%d')
    status_filter = str(request.args.get('status') or 'all').strip()
    type_filter = str(request.args.get('type') or 'all').strip().upper()
    month_filter = str(request.args.get('month') or '').strip()  # YYYY-MM
    q_filter = str(request.args.get('q') or '').strip().lower()

    conn = get_db()
    _ensure_leave_applications_table(conn)
    _ensure_leave_settings_table(conn)

    emp_rows = conn.execute("""
        SELECT id, emp_id_en, emp_id_bn, name_bn, name_en, section_en, section_bn,
               designation_bn, designation_en, joining_date_en, joining_date_bn,
               leave_records, leave_cl_taken, leave_sl_taken, leave_el_taken, leave_start_date
        FROM employees
        ORDER BY CAST(emp_id_en AS INTEGER) ASC, id ASC
    """).fetchall()
    emp_by_card = {str(r['emp_id_en']).strip(): r for r in emp_rows}

    la_rows = conn.execute("""
        SELECT * FROM leave_applications
        ORDER BY
            CASE status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 ELSE 2 END ASC,
            from_date DESC, id DESC
    """).fetchall()

    # Load custom leave settings for current year for fast pending balance calculation
    cur_yr = ref_d.year
    settings_map = {}
    for sr in conn.execute("SELECT emp_id, year_start_date, prev_el_override FROM employee_leave_settings WHERE reg_year = ?", (cur_yr,)).fetchall():
        settings_map[str(sr['emp_id']).strip()] = sr

    on_leave_today = []
    on_leave_seen = set()
    on_leave_by_type = {'CL': 0, 'SL': 0, 'EL': 0, 'ML': 0}
    pending_list = []
    upcoming_list = []
    all_apps = []
    approved_this_month = 0
    cur_ym = ref_d.strftime('%Y-%m')

    for r in la_rows:
        card = str(r['emp_id_en'] or '').strip()
        er = emp_by_card.get(card)
        fd = _parse_any_date(r['from_date'])
        td = _parse_any_date(r['to_date'] or r['from_date'])
        if fd and (not td or td < fd):
            td = fd
        ret_iso = ''
        if td:
            rd = td + timedelta(days=1)
            if rd.weekday() == 4:
                rd += timedelta(days=1)
            ret_iso = rd.strftime('%Y-%m-%d')

        bd_json_raw = r['breakdown_json'] if 'breakdown_json' in r.keys() else ''
        ltype_canon, bd_obj, _ = _normalize_leave_breakdown(r['leave_type'], int(r['days'] or 1), bd_json_raw)
        item = {
            'id': r['id'],
            'emp_db_id': er['id'] if er else r['emp_db_id'],
            'emp_id_en': card,
            'name_bn': (er['name_bn'] if er else r['emp_name_bn']) or '',
            'name_en': (er['name_en'] if er else r['emp_name_en']) or '',
            'section_en': (er['section_en'] if er else r['section_en']) or '',
            'designation_bn': (er['designation_bn'] if er else r['designation_bn']) or '',
            'leave_type': ltype_canon,
            'breakdown': bd_obj,
            'from_date': r['from_date'],
            'to_date': r['to_date'] or r['from_date'],
            'date_range_bn': _format_leave_date_range_bn(r['from_date'], r['to_date'] or r['from_date']),
            'return_date': ret_iso,
            'return_date_bn': _iso_to_bn_date(ret_iso) if ret_iso else '',
            'days': int(r['days'] or 1),
            'reason': r['reason'] or '',
            'leave_address': r['leave_address'] or '',
            'status': r['status'] or 'Approved',
            'approver': r['approver'] or '',
            'reject_reason': r['reject_reason'] or '',
            'source': r['source'] or 'form16',
            'created_at': r['created_at'] or '',
            'decided_at': r['decided_at'] or ''
        }

        st = item['status']
        if st == 'Approved':
            if (r['from_date'] or '').startswith(cur_ym):
                approved_this_month += 1
            if fd and td and fd <= ref_d <= td:
                if card not in on_leave_seen:
                    on_leave_seen.add(card)
                    on_leave_today.append(item)
                    for bk in bd_obj.keys():
                        if bk in on_leave_by_type:
                            on_leave_by_type[bk] += 1
            elif fd and fd > ref_d:
                upcoming_list.append(item)
        elif st == 'Pending':
            # Attach live BLA 2006 remaining balance for HR decision-making
            if er:
                sr = settings_map.get(card)
                ent = calculate_employee_leave_entitlement(
                    er, fd.year if fd else cur_yr,
                    custom_year_start=(sr['year_start_date'] if sr else None),
                    prev_el_override=(sr['prev_el_override'] if sr else None),
                    conn=conn
                )
                item['balance'] = {
                    'CL': ent['cl_balance'],
                    'SL': ent['sl_balance'],
                    'EL': ent['el_balance']
                }
            pending_list.append(item)

        # Apply history filters
        ok = True
        if status_filter != 'all' and st.lower() != status_filter.lower():
            ok = False
        if type_filter != 'ALL' and type_filter not in item['leave_type'].split('+'):
            ok = False
        if month_filter and not (item['from_date'].startswith(month_filter) or item['to_date'].startswith(month_filter)):
            ok = False
        if q_filter:
            hay = f"{card} {item['name_bn']} {item['name_en']} {item['section_en']} {item['reason']}".lower()
            if q_filter not in hay:
                ok = False
        if ok:
            all_apps.append(item)

    # Also detect any direct Form 08 leave_records overlapping ref_d not yet in leave_applications
    for er in emp_rows:
        card = str(er['emp_id_en'] or '').strip()
        if card in on_leave_seen or not er['leave_records']:
            continue
        try:
            recs = json.loads(er['leave_records'])
            if not isinstance(recs, list):
                continue
        except Exception:
            continue
        for rec in recs:
            if not isinstance(rec, dict):
                continue
            fd = _parse_any_date(rec.get('startIso') or rec.get('start') or rec.get('dateBn') or '')
            td = _parse_any_date(rec.get('endIso') or rec.get('end') or '')
            days_r = max(1, _safe_int_bn(rec.get('days'), 1))
            if fd and not td:
                td = fd + timedelta(days=days_r - 1)
            if fd and td and fd <= ref_d <= td:
                on_leave_seen.add(card)
                ltype_r = str(rec.get('type') or 'CL').upper()
                rd = td + timedelta(days=1)
                if rd.weekday() == 4:
                    rd += timedelta(days=1)
                on_leave_today.append({
                    'id': None,
                    'emp_db_id': er['id'],
                    'emp_id_en': card,
                    'name_bn': er['name_bn'] or '',
                    'name_en': er['name_en'] or '',
                    'section_en': er['section_en'] or '',
                    'designation_bn': er['designation_bn'] or er['designation_en'] or '',
                    'leave_type': ltype_r,
                    'from_date': fd.strftime('%Y-%m-%d'),
                    'to_date': td.strftime('%Y-%m-%d'),
                    'date_range_bn': _format_leave_date_range_bn(fd.strftime('%Y-%m-%d'), td.strftime('%Y-%m-%d')),
                    'return_date': rd.strftime('%Y-%m-%d'),
                    'return_date_bn': _iso_to_bn_date(rd.strftime('%Y-%m-%d')),
                    'days': days_r,
                    'reason': rec.get('reason') or 'রেজিস্টার এন্ট্রি',
                    'status': 'Approved',
                    'source': 'register'
                })
                if ltype_r in on_leave_by_type:
                    on_leave_by_type[ltype_r] += 1
                break

    upcoming_list.sort(key=lambda x: x['from_date'])
    conn.close()

    return jsonify({
        'success': True,
        'ref_date': ref_iso,
        'ref_date_bn': _iso_to_bn_date(ref_iso),
        'counts': {
            'on_leave_today': len(on_leave_today),
            'pending': len(pending_list),
            'upcoming': len(upcoming_list),
            'approved_this_month': approved_this_month,
            'total_applications': len(la_rows)
        },
        'on_leave_by_type': on_leave_by_type,
        'on_leave_today': on_leave_today,
        'pending_list': pending_list,
        'upcoming_list': upcoming_list,
        'applications': all_apps
    })


@app.route('/api/leave-management/applications', methods=['POST'])
def api_leave_management_create():
    data = request.get_json(silent=True) or {}
    emp_id = str(data.get('emp_id') or '').strip()
    leave_type = str(data.get('leave_type') or '').strip().upper()
    from_date = str(data.get('from_date') or '').strip()
    to_date = str(data.get('to_date') or from_date).strip()
    reason = str(data.get('reason') or '').strip()
    leave_address = str(data.get('leave_address') or '').strip()
    approver = str(data.get('approver') or 'ম্যানেজার (এইচ.আর)').strip()
    req_status = str(data.get('status') or 'Approved').strip().capitalize()
    if req_status not in ('Approved', 'Pending'):
        req_status = 'Approved'
    days_num = _safe_int_bn(data.get('days'), 0)

    if not emp_id or (not leave_type and not data.get('breakdown')) or not from_date:
        return jsonify({'success': False, 'message': 'কর্মী, ছুটির ধরন এবং শুরুর তারিখ অবশ্যই দিতে হবে।'}), 400

    payload, code = _create_leave_application_core(
        emp_id=emp_id,
        leave_type=leave_type,
        from_date=from_date,
        to_date=to_date,
        days_num=days_num,
        breakdown=data.get('breakdown'),
        reason=reason,
        leave_address=leave_address,
        status=req_status,
        approver=approver,
        source=str(data.get('source') or 'leave_hub')
    )
    return jsonify(payload), code


@app.route('/api/leave-management/applications/<int:app_id>/decision', methods=['POST'])
def api_leave_management_decision(app_id):
    data = request.get_json(silent=True) or {}
    action = str(data.get('action') or '').strip().lower()
    reject_reason = str(data.get('reject_reason') or '').strip()
    approver = str(data.get('approver') or 'ম্যানেজার (এইচ.আর)').strip()

    if action not in ('approve', 'reject', 'cancel'):
        return jsonify({'success': False, 'message': 'সঠিক অ্যাকশন দিন (approve / reject / cancel)।'}), 400

    conn = get_db()
    _ensure_leave_applications_table(conn)
    app_row = conn.execute("SELECT * FROM leave_applications WHERE id = ?", (app_id,)).fetchone()
    if not app_row:
        conn.close()
        return jsonify({'success': False, 'message': 'ছুটির আবেদন পাওয়া যায়নি।'}), 404

    emp_row = conn.execute("""
        SELECT id, emp_id_en, name_bn, name_en, leave_records,
               leave_cl_taken, leave_sl_taken, leave_el_taken
        FROM employees WHERE emp_id_en = ? OR id = ?
    """, (app_row['emp_id_en'], app_row['emp_db_id'])).fetchone()

    prev_status = app_row['status']
    new_status = 'Approved' if action == 'approve' else ('Rejected' if action == 'reject' else 'Cancelled')
    now_str = bd_now().strftime('%Y-%m-%d %H:%M:%S')

    conn.execute("""
        UPDATE leave_applications
        SET status = ?, approver = ?, reject_reason = ?, decided_at = ?
        WHERE id = ?
    """, (new_status, approver, reject_reason, now_str, app_id))

    recs = None
    cl_t = sl_t = el_t = None
    if emp_row:
        app_dict = dict(app_row)
        app_dict['approver'] = approver
        if new_status == 'Approved':
            recs, cl_t, sl_t, el_t = _sync_leave_app_to_employee(conn, emp_row, app_dict, action='add')
        else:
            recs, cl_t, sl_t, el_t = _sync_leave_app_to_employee(conn, emp_row, app_dict, action='remove')

    conn.commit()
    conn.close()

    emp_name = app_row['emp_name_bn'] or app_row['emp_name_en'] or app_row['emp_id_en']
    if new_status == 'Approved':
        msg = f'✅ {emp_name}-এর {app_row["days"]} দিনের {app_row["leave_type"]} ছুটি অনুমোদিত হয়ে অটোমেটিক ফর্ম ০৮ (ছুটি রেজিস্টার) ও ড্যাশবোর্ডে যুক্ত হয়েছে!'
    elif new_status == 'Rejected':
        msg = f'❌ {emp_name}-এর ছুটির আবেদন প্রত্যাখ্যান করা হয়েছে।'
    else:
        msg = f'↩️ {emp_name}-এর ছুটি বাতিল করা হয়েছে এবং ছুটি রেজিস্টার থেকে ব্যালেন্স ফেরত দেওয়া হয়েছে!'

    return jsonify({
        'success': True,
        'app_id': app_id,
        'status': new_status,
        'emp_db_id': emp_row['id'] if emp_row else app_row['emp_db_id'],
        'emp_id_en': app_row['emp_id_en'],
        'leave_records': recs,
        'leave_cl_taken': cl_t,
        'leave_sl_taken': sl_t,
        'leave_el_taken': el_t,
        'message': msg
    })


@app.route('/api/leave-management/applications/<int:app_id>', methods=['DELETE'])
def api_leave_management_delete(app_id):
    conn = get_db()
    _ensure_leave_applications_table(conn)
    app_row = conn.execute("SELECT * FROM leave_applications WHERE id = ?", (app_id,)).fetchone()
    if not app_row:
        conn.close()
        return jsonify({'success': False, 'message': 'ছুটির রেকর্ড পাওয়া যায়নি।'}), 404

    emp_row = conn.execute("""
        SELECT id, emp_id_en, name_bn, name_en, leave_records,
               leave_cl_taken, leave_sl_taken, leave_el_taken
        FROM employees WHERE emp_id_en = ? OR id = ?
    """, (app_row['emp_id_en'], app_row['emp_db_id'])).fetchone()

    conn.execute("DELETE FROM leave_applications WHERE id = ?", (app_id,))

    recs = None
    cl_t = sl_t = el_t = None
    if emp_row:
        # Always remove from employees.leave_records regardless of status so Form 08 Register never keeps deleted leaves
        recs, cl_t, sl_t, el_t = _sync_leave_app_to_employee(conn, emp_row, dict(app_row), action='remove')

    conn.commit()
    conn.close()
    return jsonify({
        'success': True,
        'app_id': app_id,
        'emp_db_id': emp_row['id'] if emp_row else app_row['emp_db_id'],
        'emp_id_en': app_row['emp_id_en'],
        'leave_records': recs,
        'leave_cl_taken': cl_t,
        'leave_sl_taken': sl_t,
        'leave_el_taken': el_t,
        'message': '🗑️ ছুটির রেকর্ড স্থায়ীভাবে মুছে ফেলা হয়েছে এবং ফর্ম ০৮ ছুটি রেজিস্টার থেকেও সরানো হয়েছে।'
    })


# =====================================================================
# FACTORY & GOVERNMENT HOLIDAY CALENDAR ENGINE (BD Garments + Manual Holidays)
# Automatically applies immediately to Daily Attendance, Monthly Sheet, OT, Payroll & Dashboard!
# =====================================================================

_HOLIDAYS_CACHE = {'loaded': False, 'map': {}}
_HOLIDAYS_LOCK = threading.Lock()

# Standard Bangladesh Garments / RMG Public & Festival Holidays (editable/deletable by HR)
def _get_bd_garments_holiday_presets(year):
    y = int(year)
    # Fixed national / garment holidays for any year
    presets = [
        (f'{y}-02-21', 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস (২১শে ফেব্রুয়ারি)', 'Shaheed Day & International Mother Language Day', 'govt', 'সরকারি ও গার্মেন্টস ছুটি'),
        (f'{y}-03-26', 'মহান স্বাধীনতা ও জাতীয় দিবস (২৬শে মার্চ)', 'Independence & National Day', 'govt', 'সরকারি ও গার্মেন্টস ছুটি'),
        (f'{y}-04-14', 'পহেলা বৈশাখ / বাংলা নববর্ষ (১৪ই এপ্রিল)', 'Pahela Baishakh (Bengali New Year)', 'govt', 'সরকারি ও গার্মেন্টস ছুটি'),
        (f'{y}-05-01', 'মহান মে দিবস (১লা মে)', 'May Day / International Workers Day', 'govt', 'সরকারি ও গার্মেন্টস ছুটি'),
        (f'{y}-12-16', 'মহান বিজয় দিবস (১৬ই ডিসেম্বর)', 'Victory Day', 'govt', 'সরকারি ও গার্মেন্টস ছুটি'),
        (f'{y}-12-25', 'বড়দিন (Christmas Day)', 'Christmas Day', 'govt', 'সরকারি ছুটি'),
    ]
    # Lunar / religious festival dates (Bangladesh Govt Calendar — HR can adjust if moon sighting shifts by 1 day)
    lunar_by_year = {
        2026: [
            ('2026-03-17', 'শব-ই-কদর (লাইলাতুল কদর)', 'Shab-e-Qadr', 'govt', 'চাঁদ দেখার ওপর নির্ভরশীল'),
            ('2026-03-20', 'ঈদ-উল-ফিতর (সরকারি ছুটি - ১ম দিন)', 'Eid-ul-Fitr Day 1', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2026-03-21', 'ঈদ-উল-ফিতর (সরকারি ছুটি - ২য় দিন)', 'Eid-ul-Fitr Day 2', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2026-03-22', 'ঈদ-উল-ফিতর (সরকারি ছুটি - ৩য় দিন)', 'Eid-ul-Fitr Day 3', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2026-05-26', 'ঈদ-উল-আযহা (সরকারি ছুটি - ১ম দিন)', 'Eid-ul-Adha Day 1', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2026-05-27', 'ঈদ-উল-আযহা (সরকারি ছুটি - ২য় দিন)', 'Eid-ul-Adha Day 2', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2026-05-28', 'ঈদ-উল-আযহা (সরকারি ছুটি - ৩য় দিন)', 'Eid-ul-Adha Day 3', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2026-06-26', 'পবিত্র আশুরা (মহররম)', 'Ashura', 'govt', 'সরকারি ছুটি'),
            ('2026-08-26', 'ঈদ-ই-মিলাদুন্নবী (সা.)', 'Eid-e-Miladunnabi', 'govt', 'সরকারি ছুটি'),
            ('2026-10-20', 'দুর্গাপূজা (বিজয়া দশমী)', 'Durga Puja (Bijoya Dashami)', 'govt', 'সরকারি ও গার্মেন্টস ছুটি'),
        ],
        2027: [
            ('2027-03-07', 'শব-ই-কদর (লাইলাতুল কদর)', 'Shab-e-Qadr', 'govt', 'চাঁদ দেখার ওপর নির্ভরশীল'),
            ('2027-03-09', 'ঈদ-উল-ফিতর (সরকারি ছুটি - ১ম দিন)', 'Eid-ul-Fitr Day 1', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2027-03-10', 'ঈদ-উল-ফিতর (সরকারি ছুটি - ২য় দিন)', 'Eid-ul-Fitr Day 2', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2027-03-11', 'ঈদ-উল-ফিতর (সরকারি ছুটি - ৩য় দিন)', 'Eid-ul-Fitr Day 3', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2027-05-16', 'ঈদ-উল-আযহা (সরকারি ছুটি - ১ম দিন)', 'Eid-ul-Adha Day 1', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2027-05-17', 'ঈদ-উল-আযহা (সরকারি ছুটি - ২য় দিন)', 'Eid-ul-Adha Day 2', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2027-05-18', 'ঈদ-উল-আযহা (সরকারি ছুটি - ৩য় দিন)', 'Eid-ul-Adha Day 3', 'govt', 'সরকারি ও গার্মেন্টস ঈদ ছুটি'),
            ('2027-06-15', 'পবিত্র আশুরা (মহররম)', 'Ashura', 'govt', 'সরকারি ছুটি'),
            ('2027-08-15', 'ঈদ-ই-মিলাদুন্নবী (সা.)', 'Eid-e-Miladunnabi', 'govt', 'সরকারি ছুটি'),
            ('2027-10-10', 'দুর্গাপূজা (বিজয়া দশমী)', 'Durga Puja (Bijoya Dashami)', 'govt', 'সরকারি ও গার্মেন্টস ছুটি'),
        ]
    }
    presets.extend(lunar_by_year.get(y, []))
    presets.sort(key=lambda x: x[0])
    return presets


def _ensure_factory_holidays_table(conn):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS factory_holidays (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            holiday_date TEXT NOT NULL UNIQUE,
            title_bn TEXT NOT NULL,
            title_en TEXT DEFAULT '',
            category TEXT DEFAULT 'govt',
            notes TEXT DEFAULT '',
            is_active INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_factory_holidays_date ON factory_holidays(holiday_date)")


def _seed_bd_garments_holidays(conn, year=2026, only_if_empty=False):
    _ensure_factory_holidays_table(conn)
    if only_if_empty:
        cnt = conn.execute("SELECT COUNT(*) FROM factory_holidays").fetchone()[0]
        if cnt > 0:
            return 0
    now_str = bd_now().strftime('%Y-%m-%d %H:%M:%S')
    added = 0
    for h_date, t_bn, t_en, cat, note in _get_bd_garments_holiday_presets(year):
        cur = conn.execute("""
            INSERT OR IGNORE INTO factory_holidays (holiday_date, title_bn, title_en, category, notes, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, 1, ?)
        """, (h_date, t_bn, t_en, cat, note, now_str))
        if cur.rowcount > 0:
            added += 1
    conn.commit()
    return added


def _invalidate_holidays_cache():
    with _HOLIDAYS_LOCK:
        _HOLIDAYS_CACHE['loaded'] = False
        _HOLIDAYS_CACHE['map'] = {}


def _get_active_holidays_map(conn=None):
    with _HOLIDAYS_LOCK:
        if _HOLIDAYS_CACHE['loaded']:
            return _HOLIDAYS_CACHE['map']
    close_after = False
    if conn is None:
        conn = get_db()
        close_after = True
    try:
        _ensure_factory_holidays_table(conn)
        _seed_bd_garments_holidays(conn, year=bd_now().year, only_if_empty=True)
        rows = conn.execute("""
            SELECT id, holiday_date, title_bn, title_en, category, notes
            FROM factory_holidays
            WHERE is_active = 1
        """).fetchall()
        mp = {}
        for r in rows:
            dt = _parse_any_date(r['holiday_date'])
            if dt:
                mp[dt] = {
                    'id': r['id'],
                    'holiday_date': r['holiday_date'],
                    'title_bn': r['title_bn'] or '',
                    'title_en': r['title_en'] or '',
                    'category': r['category'] or 'govt',
                    'notes': r['notes'] or ''
                }
        with _HOLIDAYS_LOCK:
            _HOLIDAYS_CACHE['map'] = mp
            _HOLIDAYS_CACHE['loaded'] = True
        return mp
    finally:
        if close_after:
            conn.close()


@app.route('/api/holidays', methods=['GET'])
def api_get_holidays():
    year_param = str(request.args.get('year') or '').strip()
    cat_param = str(request.args.get('category') or 'all').strip().lower()
    today_d = bd_now().date()
    weekday_bn = ['সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার', 'রবিবার']

    conn = get_db()
    _ensure_factory_holidays_table(conn)
    _seed_bd_garments_holidays(conn, year=today_d.year, only_if_empty=True)

    rows = conn.execute("""
        SELECT id, holiday_date, title_bn, title_en, category, notes, is_active, created_at
        FROM factory_holidays
        ORDER BY holiday_date ASC
    """).fetchall()
    conn.close()

    items = []
    govt_cnt = 0
    factory_cnt = 0
    active_cnt = 0
    upcoming_cnt = 0
    years_set = set([today_d.year, today_d.year + 1])

    for r in rows:
        dt = _parse_any_date(r['holiday_date'])
        if dt:
            years_set.add(dt.year)
        if year_param and year_param != 'all':
            if not str(r['holiday_date']).startswith(year_param):
                continue
        cat = (r['category'] or 'govt').lower()
        is_act = int(r['is_active'] if r['is_active'] is not None else 1)
        if is_act:
            active_cnt += 1
            if cat == 'factory':
                factory_cnt += 1
            else:
                govt_cnt += 1
            if dt and dt >= today_d:
                upcoming_cnt += 1
        if cat_param != 'all' and cat != cat_param:
            continue
        items.append({
            'id': r['id'],
            'holiday_date': r['holiday_date'],
            'date_bn': _iso_to_bn_date(r['holiday_date']),
            'weekday_bn': weekday_bn[dt.weekday()] if dt else '',
            'is_friday': (dt.weekday() == 4) if dt else False,
            'is_today': (dt == today_d) if dt else False,
            'is_past': (dt < today_d) if dt else False,
            'title_bn': r['title_bn'] or '',
            'title_en': r['title_en'] or '',
            'category': cat,
            'notes': r['notes'] or '',
            'is_active': bool(is_act),
            'created_at': r['created_at'] or ''
        })

    return jsonify({
        'success': True,
        'today_date': today_d.strftime('%Y-%m-%d'),
        'years': sorted(years_set),
        'counts': {
            'total': len(items),
            'active': active_cnt,
            'govt': govt_cnt,
            'factory': factory_cnt,
            'upcoming': upcoming_cnt
        },
        'holidays': items
    })


@app.route('/api/holidays', methods=['POST'])
def api_add_holiday():
    data = request.get_json(silent=True) or {}
    from_raw = str(data.get('from_date') or data.get('holiday_date') or '').strip()
    to_raw = str(data.get('to_date') or from_raw).strip()
    title_bn = str(data.get('title_bn') or '').strip()
    title_en = str(data.get('title_en') or '').strip()
    category = str(data.get('category') or 'factory').strip().lower()
    if category not in ('govt', 'factory'):
        category = 'factory'
    notes = str(data.get('notes') or '').strip()

    d1 = _parse_any_date(from_raw)
    d2 = _parse_any_date(to_raw) or d1
    if not d1:
        return jsonify({'success': False, 'message': 'সঠিক ছুটির তারিখ নির্বাচন করুন।'}), 400
    if d2 < d1:
        d2 = d1
    if not title_bn:
        return jsonify({'success': False, 'message': 'ছুটির নাম লিখুন (যেমনঃ মহান বিজয় দিবস বা ফ্যাক্টরি বিশেষ ছুটি)।'}), 400

    span_days = (d2 - d1).days + 1
    if span_days > 31:
        return jsonify({'success': False, 'message': 'একবারে সর্বোচ্চ ৩১ দিনের রেঞ্জ যোগ করা যাবে।'}), 400

    conn = get_db()
    _ensure_factory_holidays_table(conn)
    now_str = bd_now().strftime('%Y-%m-%d %H:%M:%S')
    saved_dates = []
    cur_d = d1
    day_idx = 1
    while cur_d <= d2:
        iso_d = cur_d.strftime('%Y-%m-%d')
        t_lbl = f"{title_bn} ({_to_bn_digits(day_idx)}য় দিন)" if span_days > 1 else title_bn
        conn.execute("""
            INSERT INTO factory_holidays (holiday_date, title_bn, title_en, category, notes, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, 1, ?)
            ON CONFLICT(holiday_date) DO UPDATE SET
                title_bn = excluded.title_bn,
                title_en = excluded.title_en,
                category = excluded.category,
                notes = excluded.notes,
                is_active = 1
        """, (iso_d, t_lbl, title_en, category, notes, now_str))
        saved_dates.append(iso_d)
        cur_d += timedelta(days=1)
        day_idx += 1

    conn.commit()
    conn.close()
    _invalidate_holidays_cache()

    cat_bn = 'সরকারি/গার্মেন্টস ছুটি' if category == 'govt' else 'ফ্যাক্টরি/বিশেষ ছুটি'
    date_disp = _format_leave_date_range_bn(saved_dates[0], saved_dates[-1])
    return jsonify({
        'success': True,
        'saved_count': len(saved_dates),
        'dates': saved_dates,
        'message': f'✅ {date_disp} ({_to_bn_digits(len(saved_dates))} দিন) — "{title_bn}" [{cat_bn}] সার্ভারে হলিডে হিসেবে চালু হয়েছে! এখন থেকে দৈনিক/মাসিক হাজিরা ও ড্যাশবোর্ডে এটি হলিডে হিসেবে গণ্য হবে।'
    })


@app.route('/api/holidays/<int:hid>', methods=['PUT'])
def api_update_holiday(hid):
    data = request.get_json(silent=True) or {}
    conn = get_db()
    _ensure_factory_holidays_table(conn)
    row = conn.execute("SELECT * FROM factory_holidays WHERE id = ?", (hid,)).fetchone()
    if not row:
        conn.close()
        return jsonify({'success': False, 'message': 'হলিডে রেকর্ড পাওয়া যায়নি।'}), 404

    title_bn = str(data.get('title_bn') if 'title_bn' in data else row['title_bn']).strip() or row['title_bn']
    title_en = str(data.get('title_en') if 'title_en' in data else (row['title_en'] or '')).strip()
    category = str(data.get('category') if 'category' in data else (row['category'] or 'govt')).strip().lower()
    if category not in ('govt', 'factory'):
        category = 'govt'
    notes = str(data.get('notes') if 'notes' in data else (row['notes'] or '')).strip()
    if 'is_active' in data:
        is_active = 1 if bool(data.get('is_active')) else 0
    else:
        is_active = int(row['is_active'] if row['is_active'] is not None else 1)

    conn.execute("""
        UPDATE factory_holidays
        SET title_bn = ?, title_en = ?, category = ?, notes = ?, is_active = ?
        WHERE id = ?
    """, (title_bn, title_en, category, notes, is_active, hid))
    conn.commit()
    conn.close()
    _invalidate_holidays_cache()

    st_msg = '✅ হলিডে চালু করা হয়েছে' if is_active else '⏸️ হলিডে সাময়িকভাবে বন্ধ (কার্যদিবস) করা হয়েছে'
    return jsonify({'success': True, 'is_active': bool(is_active), 'message': f'{st_msg}: {title_bn}'})


@app.route('/api/holidays/<int:hid>', methods=['DELETE'])
def api_delete_holiday(hid):
    conn = get_db()
    _ensure_factory_holidays_table(conn)
    row = conn.execute("SELECT title_bn, holiday_date FROM factory_holidays WHERE id = ?", (hid,)).fetchone()
    if not row:
        conn.close()
        return jsonify({'success': False, 'message': 'হলিডে রেকর্ড পাওয়া যায়নি।'}), 404
    conn.execute("DELETE FROM factory_holidays WHERE id = ?", (hid,))
    conn.commit()
    conn.close()
    _invalidate_holidays_cache()
    return jsonify({'success': True, 'message': f'🗑️ "{row["title_bn"]}" ({_iso_to_bn_date(row["holiday_date"])}) হলিডে তালিকা থেকে মুছে ফেলা হয়েছে।'})


@app.route('/api/holidays/seed-bd-garments', methods=['POST'])
def api_seed_bd_garments_holidays():
    data = request.get_json(silent=True) or {}
    try:
        yr = int(data.get('year') or bd_now().year)
    except Exception:
        yr = bd_now().year
    conn = get_db()
    added = _seed_bd_garments_holidays(conn, year=yr, only_if_empty=False)
    conn.close()
    _invalidate_holidays_cache()
    if added > 0:
        msg = f'✅ {_to_bn_digits(yr)} সালের বাংলাদেশ সরকারি ও গার্মেন্টস-এর {_to_bn_digits(added)}টি ছুটি হলিডে তালিকায় যোগ হয়েছে!'
    else:
        msg = f'ℹ️ {_to_bn_digits(yr)} সালের সকল সরকারি ও গার্মেন্টস ছুটি ইতিমধ্যেই তালিকায় যুক্ত আছে।'
    return jsonify({'success': True, 'added': added, 'year': yr, 'message': msg})

# =====================================================================
# JANUARY 2027 GAZETTE 2026 INCREMENT & SALARY ADJUSTMENT ENGINE
# (Bangladesh Gazette, Dec 12, 2026 — 'গার্মেন্টস' শিল্প নিম্নতম মজুরী ২০২৬)
# =====================================================================

GAZETTE_2026_GRADES = [
    {'code': '১', 'label_bn': 'গ্রেড-১ (সিনিয়র অপারেটর / ডিজাইনার)', 'schedule': 'ক (শ্রমিক)', 'min_gross': 21500, 'basic': 12180, 'hr': 6090},
    {'code': '২', 'label_bn': 'গ্রেড-২ (অপারেটর / পলিম্যান)', 'schedule': 'ক (শ্রমিক)', 'min_gross': 20000, 'basic': 11180, 'hr': 5590},
    {'code': '৩', 'label_bn': 'গ্রেড-৩ (জুনিয়র অপারেটর)', 'schedule': 'ক (শ্রমিক)', 'min_gross': 19202, 'basic': 10648, 'hr': 5324},
    {'code': '৪', 'label_bn': 'গ্রেড-৪ (সহকারী অপারেটর / হেলপার)', 'schedule': 'ক (শ্রমিক)', 'min_gross': 17000, 'basic': 9180, 'hr': 4590},
    {'code': 'ট্রেনি', 'label_bn': 'ট্রেনি (শিক্ষানবিশ শ্রমিক, ৩ মাস)', 'schedule': 'ক (শ্রমিক)', 'min_gross': 13505, 'basic': 6850, 'hr': 3425},
    {'code': 'কর্মচারী-১', 'label_bn': 'কর্মচারী-১ (স্টোর কিপার / উচ্চমান / অফিসার)', 'schedule': 'খ (কর্মচারী)', 'min_gross': 26300, 'basic': 15380, 'hr': 7690},
    {'code': 'কর্মচারী-২', 'label_bn': 'কর্মচারী-২ (হিসাব / স্টোর সহকারী / ক্যাশিয়ার)', 'schedule': 'খ (কর্মচারী)', 'min_gross': 22010, 'basic': 12520, 'hr': 6260},
    {'code': 'কর্মচারী-৩', 'label_bn': 'কর্মচারী-৩ (অফিস সহকারী / গার্ড / ড্রাইভার)', 'schedule': 'খ (কর্মচারী)', 'min_gross': 21005, 'basic': 11850, 'hr': 5925},
    {'code': 'কর্মচারী-৪', 'label_bn': 'কর্মচারী-৪ (পিয়ন / কুক / ক্লিনার / জুঃ গার্ড)', 'schedule': 'খ (কর্মচারী)', 'min_gross': 17450, 'basic': 9480, 'hr': 4740},
    {'code': 'কর্মচারী-শিক্ষানবিশ', 'label_bn': 'কর্মচারী-শিক্ষানবিশ (৬ মাস)', 'schedule': 'খ (কর্মচারী)', 'min_gross': 13610, 'basic': 6920, 'hr': 3460},
]
GAZETTE_2026_MAP = {g['code']: g for g in GAZETTE_2026_GRADES}


def _ensure_gazette_2027_table(conn):
    conn.execute('''
    CREATE TABLE IF NOT EXISTS gazette_2027_increments (
        emp_id_en TEXT PRIMARY KEY,
        mapped_grade TEXT DEFAULT '',
        custom_gross REAL,
        include_5pct INTEGER DEFAULT 1,
        note TEXT DEFAULT '',
        prev_gross_snapshot REAL,
        prev_grade_snapshot TEXT DEFAULT '',
        applied_at TEXT DEFAULT '',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')


def _smart_map_gazette_2026_grade(sec_en, desig_en, desig_bn, old_grade, old_gross, service_months):
    """Intelligently map legacy 2018/2023 grade & designation into official 2026 Gazette Schedule-ক/খ grade."""
    g_raw = str(old_grade or '').strip()
    if g_raw in GAZETTE_2026_MAP and g_raw not in ('ট্রেনি',):
        # Already a clean 2026 code — verify production trainee hasn't completed >= 6 months
        pass

    sec = str(sec_en or '').lower().strip()
    desig = f"{desig_en or ''} {desig_bn or ''}".lower().strip()
    is_staff_sec = any(k in sec for k in ('head office', 'office', 'home staff', 'factory staff', 'admin', 'staff'))

    # 1. Staff / Office / Management (Schedule 'খ')
    if is_staff_sec or g_raw.startswith('কর্মচারী'):
        if g_raw in ('কর্মচারী-১', 'কর্মচারী-২', 'কর্মচারী-৩', 'কর্মচারী-৪', 'কর্মচারী-শিক্ষানবিশ'):
            return g_raw
        if any(k in desig for k in ('cook', 'cleaner', 'sweeper', 'peon', 'darwan', 'loader', 'junior security', 'jr. security', 'jr security', 'পিয়ন', 'ক্লিনার', 'কুক', 'বাবুর্চি')):
            return 'কর্মচারী-৪'
        if any(k in desig for k in ('driver', 'security', 'guard', 'time keeper', 'data entry', 'office assistant', 'jr. executive', 'junior executive', 'ড্রাইভার', 'সিকিউরিটি', 'গার্ড')):
            if 'heavy' in desig:
                return 'কর্মচারী-২'
            return 'কর্মচারী-৩'
        if any(k in desig for k in ('accounts assistant', 'store assistant', 'cashier', 'computer', 'হিসাব সহকারী', 'ক্যাশিয়ার')):
            return 'কর্মচারী-২'
        if any(k in desig for k in ('manager', 'executive', 'apm', 'incharge', 'in-charge', 'commercial', 'supervisor', 'store keeper', 'store', 'accountant', 'officer', 'সুপারভাইজার', 'ম্যানেজার')):
            return 'কর্মচারী-১'
        if old_gross >= 25000:
            return 'কর্মচারী-১'
        if old_gross >= 20000:
            return 'কর্মচারী-২'
        if old_gross >= 16000:
            return 'কর্মচারী-৩'
        return 'কর্মচারী-৪'

    # 2. Production Workers (Schedule 'ক')
    if any(k in desig for k in ('senior', 'sr.', 'sr ', 'designer', 'foreman', 'সিনিয়র', 'ডিজাইনার')) and 'junior' not in desig:
        return '১'
    if 'mechanic' in desig or 'মেকানিক' in desig:
        return '৩' if any(k in desig for k in ('asst', 'assistant', 'jr', 'junior', 'সহকারী')) else '১'
    if any(k in desig for k in ('junior operator', 'jr. operator', 'jr operator', 'জুনিয়র অপারেটর')):
        return '৩'
    if any(k in desig for k in ('trainee', 'apprentice', 'শিক্ষানবিশ', 'শিক্ষানবিস', 'ট্রেনি')):
        # Gazette Rule: Apprentice period is max 3 months (allow up to 6m grace if still on trainee gross <= 9875)
        if service_months < 6.0 and old_gross <= 9875:
            return 'ট্রেনি'
        return '৪'
    if any(k in desig for k in ('helper', 'assistant operator', 'asst. operator', 'হেলপার', 'সহকারী')):
        if service_months < 4.0 and old_gross <= 9875:
            return 'ট্রেনি'
        return '৪'
    if any(k in desig for k in ('operator', 'অপারেটর', 'sample', 'polyman', 'packing', 'printer', 'printing')):
        return '২'

    # Fallback: normalize legacy digit grades
    g_en = g_raw.translate(str.maketrans('০১২৩৪৫৬৭৮৯', '0123456789'))
    if g_en == '1':
        return '১'
    if g_en == '2':
        return '২'
    if g_en == '3':
        return '৩'
    if service_months < 4.0 and old_gross <= 9875:
        return 'ট্রেনি'
    return '৪'


def _compute_jan2027_gazette_plan(conn):
    """Compute complete Jan 1, 2027 Gazette 2026 Increment & Adjustment plan for all pre-Dec 2026 employees."""
    _ensure_gazette_2027_table(conn)
    ref_date = date(2027, 1, 1)

    ov_map = {}
    for r in conn.execute("SELECT * FROM gazette_2027_increments").fetchall():
        ov_map[str(r['emp_id_en']).strip()] = dict(r)

    emp_rows = conn.execute("""
        SELECT id, emp_id_en, emp_id_bn, name_bn, name_en, section_en, section_bn,
               designation_en, designation_bn, grade, gross_salary,
               joining_date_en, joining_date_bn, gazette_year, increment_effective
        FROM employees
        ORDER BY CAST(emp_id_en AS INTEGER), emp_id_en
    """).fetchall()

    rows_out = []
    excluded_dec2026_count = 0
    sec_agg = {}
    any_applied_at = ''

    tot_cur_gross = 0.0
    tot_new_gross = 0.0
    tot_cur_basic = 0.0
    tot_new_basic = 0.0
    eligible_5pct_count = 0
    under_1yr_count = 0
    custom_override_count = 0

    for row in emp_rows:
        card = str(row['emp_id_en'] or '').strip()
        if not card:
            continue
        join_raw = (row['joining_date_en'] or row['joining_date_bn'] or '').strip()
        join_d = _parse_any_date(join_raw)
        if not join_d and row['joining_date_bn']:
            join_d = _parse_any_date(row['joining_date_bn'])

        # Exclude Dec 2026+ joiners (already onboarded on 2026 Gazette)
        if join_d and join_d >= date(2026, 12, 1):
            excluded_dec2026_count += 1
            continue

        ov = ov_map.get(card, {})
        applied_at = str(ov.get('applied_at') or '').strip()
        if applied_at and not any_applied_at:
            any_applied_at = applied_at

        # Use pre-apply snapshot if already applied so Before vs After always stays accurate!
        if applied_at and ov.get('prev_gross_snapshot') is not None:
            old_gross = float(ov['prev_gross_snapshot'])
            old_grade = str(ov.get('prev_grade_snapshot') or row['grade'] or '').strip()
        else:
            old_gross = float(row['gross_salary']) if row['gross_salary'] else 12500.0
            old_grade = str(row['grade'] or '').strip()

        sec_en = (row['section_en'] or 'Production').strip()
        sec_bn = (row['section_bn'] or sec_en).strip()
        desig_en = (row['designation_en'] or row['designation_bn'] or 'Worker').strip()
        desig_bn = (row['designation_bn'] or desig_en).strip()

        if join_d:
            days_srv = max(0, (ref_date - join_d).days)
            service_years = round(days_srv / 365.25, 2)
            service_months = round(days_srv / 30.4375, 1)
            # Legal 1-year completion check by Jan 1, 2027 (e.g., joined <= 2026-01-01)
            eligible_5pct = (join_d <= date(2026, 1, 1))
        else:
            service_years = 1.0
            service_months = 12.0
            eligible_5pct = True

        # Old (2023 Gazette) breakdown
        old_med, old_ta, old_food = 750.0, 450.0, 1250.0
        old_allow = 2450.0
        if old_gross <= 9875.0:
            old_basic = 4950.0
            old_hr = max(0.0, round(old_gross - old_basic - old_allow, 2))
        else:
            old_basic = round((old_gross - old_allow) / 1.5, 2)
            old_hr = round(old_gross - old_allow - old_basic, 2)
        is_exempt = is_exempt_from_ot(sec_en, desig_en, card)
        old_ot_rate = 0.0 if is_exempt else round(old_basic / 104.0, 2)

        auto_grade = _smart_map_gazette_2026_grade(sec_en, desig_en, desig_bn, old_grade, old_gross, service_months)
        saved_grade = str(ov.get('mapped_grade') or '').strip()
        mapped_grade = saved_grade if saved_grade in GAZETTE_2026_MAP else auto_grade
        g_info = GAZETTE_2026_MAP.get(mapped_grade, GAZETTE_2026_MAP['৪'])
        grade_min_2026 = float(g_info['min_gross'])

        # Clause 13: 5% annual increment on basic if >= 1 year completed (unless HR unchecked include_5pct)
        include_5pct = int(ov.get('include_5pct')) if ov.get('include_5pct') is not None else (1 if eligible_5pct else 0)
        if include_5pct and eligible_5pct:
            pre_inc_basic = old_basic * 1.05
            pre_inc_gross = round(pre_inc_basic * 1.5 + old_allow, 2)
        else:
            pre_inc_basic = old_basic
            pre_inc_gross = round(old_gross, 2)

        # Clause 4: Guaranteed minimum +2,000 Tk adjustment OR 2026 Gazette grade minimum, whichever is HIGHER
        rule_plus2000_gross = round(pre_inc_gross + 2000.0)
        auto_new_gross = float(max(round(grade_min_2026), rule_plus2000_gross))

        custom_gross_raw = ov.get('custom_gross')
        is_custom = custom_gross_raw is not None and str(custom_gross_raw).strip() != ''
        if is_custom:
            final_new_gross = round(float(custom_gross_raw))
            custom_override_count += 1
        else:
            final_new_gross = round(auto_new_gross)

        # New (2026 Gazette) breakdown: Med 1000 + TA 730 + Food 1500 = 3230
        new_med, new_ta, new_food = 1000.0, 730.0, 1500.0
        new_allow = 3230.0
        if mapped_grade in GAZETTE_2026_MAP and final_new_gross == GAZETTE_2026_MAP[mapped_grade]['min_gross']:
            new_basic = float(GAZETTE_2026_MAP[mapped_grade]['basic'])
            new_hr = float(GAZETTE_2026_MAP[mapped_grade]['hr'])
        else:
            new_basic = round((final_new_gross - new_allow) / 1.5)
            new_hr = round(final_new_gross - new_allow - new_basic)
        new_ot_rate = 0.0 if is_exempt else round(new_basic / 104.0, 2)

        inc_amt = round(final_new_gross - old_gross)
        inc_pct = round((inc_amt / old_gross) * 100.0, 2) if old_gross > 0 else 0.0

        if is_custom:
            basis_bn = 'কাস্টম অনুমোদিত'
        elif final_new_gross == round(grade_min_2026) and grade_min_2026 >= rule_plus2000_gross:
            basis_bn = 'গেজেট ২০২৬ সর্বনিম্ন স্কেল'
        elif include_5pct and eligible_5pct:
            basis_bn = '৫% ইনক্রিমেন্ট + ২,০০০৳ সমন্বয়'
        else:
            basis_bn = '+২,০০০৳ ন্যূনতম সমন্বয়'

        if eligible_5pct:
            eligible_5pct_count += 1
        else:
            under_1yr_count += 1

        tot_cur_gross += old_gross
        tot_new_gross += final_new_gross
        tot_cur_basic += old_basic
        tot_new_basic += new_basic

        if sec_en not in sec_agg:
            sec_agg[sec_en] = {
                'section': sec_en, 'count': 0, 'eligible_5pct': 0,
                'current_gross': 0.0, 'new_gross': 0.0, 'increase': 0.0
            }
        sa = sec_agg[sec_en]
        sa['count'] += 1
        if eligible_5pct:
            sa['eligible_5pct'] += 1
        sa['current_gross'] += old_gross
        sa['new_gross'] += final_new_gross
        sa['increase'] += inc_amt

        rows_out.append({
            'id': row['id'],
            'emp_id_en': card,
            'emp_id_bn': row['emp_id_bn'] or _to_bn_digits(card),
            'name_bn': row['name_bn'] or row['name_en'] or '',
            'name_en': row['name_en'] or row['name_bn'] or '',
            'section_en': sec_en,
            'section_bn': sec_bn,
            'designation_en': desig_en,
            'designation_bn': desig_bn,
            'joining_date_en': join_d.isoformat() if join_d else '',
            'joining_date_bn': row['joining_date_bn'] or (_iso_to_bn_date(join_d.isoformat()) if join_d else ''),
            'service_years': service_years,
            'service_months': service_months,
            'eligible_5pct': bool(eligible_5pct),
            'include_5pct': bool(include_5pct),
            'old_grade': old_grade,
            'old_gross': round(old_gross),
            'old_basic': round(old_basic),
            'old_hr': round(old_hr),
            'old_med': int(old_med),
            'old_ta': int(old_ta),
            'old_food': int(old_food),
            'old_ot_rate': old_ot_rate,
            'auto_grade': auto_grade,
            'mapped_grade': mapped_grade,
            'grade_label_bn': g_info['label_bn'],
            'grade_min_2026': round(grade_min_2026),
            'pre_inc_gross': round(pre_inc_gross),
            'rule_plus2000_gross': int(rule_plus2000_gross),
            'auto_new_gross': round(auto_new_gross),
            'custom_gross': round(float(custom_gross_raw)) if is_custom else None,
            'final_new_gross': round(final_new_gross),
            'is_custom': is_custom,
            'is_grade_overridden': bool(saved_grade and saved_grade != auto_grade),
            'new_basic': round(new_basic),
            'new_hr': round(new_hr),
            'new_med': int(new_med),
            'new_ta': int(new_ta),
            'new_food': int(new_food),
            'new_ot_rate': new_ot_rate,
            'increase_amount': int(inc_amt),
            'increase_pct': inc_pct,
            'basis_bn': basis_bn,
            'note': str(ov.get('note') or ''),
            'applied_at': applied_at,
        })

    sec_list = []
    for sa in sorted(sec_agg.values(), key=lambda x: (-x['new_gross'], x['section'])):
        sa['current_gross'] = round(sa['current_gross'])
        sa['new_gross'] = round(sa['new_gross'])
        sa['increase'] = round(sa['increase'])
        sa['increase_pct'] = round((sa['increase'] / sa['current_gross']) * 100.0, 2) if sa['current_gross'] > 0 else 0.0
        sec_list.append(sa)

    tot_inc = round(tot_new_gross - tot_cur_gross)
    tot_inc_pct = round((tot_inc / tot_cur_gross) * 100.0, 2) if tot_cur_gross > 0 else 0.0

    return {
        'success': True,
        'effective_date': '2027-01-01',
        'effective_month_bn': 'জানুয়ারী, ২০২৭',
        'is_applied': bool(any_applied_at),
        'applied_at': any_applied_at,
        'excluded_dec2026_count': excluded_dec2026_count,
        'grades_catalog': GAZETTE_2026_GRADES,
        'summary': {
            'total_employees': len(rows_out),
            'eligible_5pct_count': eligible_5pct_count,
            'under_1yr_count': under_1yr_count,
            'custom_override_count': custom_override_count,
            'current_total_gross': round(tot_cur_gross),
            'new_total_gross': round(tot_new_gross),
            'total_increase': tot_inc,
            'total_increase_pct': tot_inc_pct,
            'current_total_basic': round(tot_cur_basic),
            'new_total_basic': round(tot_new_basic),
        },
        'sections': sec_list,
        'rows': rows_out,
    }


@app.route('/api/gazette-2027-increment', methods=['GET'])
def api_gazette_2027_increment():
    conn = get_db()
    try:
        payload = _compute_jan2027_gazette_plan(conn)
        return jsonify(payload)
    finally:
        conn.close()


@app.route('/api/gazette-2027-increment/override', methods=['POST'])
def api_gazette_2027_increment_override():
    data = request.get_json(silent=True) or {}
    emp_id_en = str(data.get('emp_id_en') or '').strip()
    if not emp_id_en:
        return jsonify({'success': False, 'message': 'কর্মীর আইডি পাওয়া যায়নি।'}), 400

    conn = get_db()
    try:
        _ensure_gazette_2027_table(conn)
        if data.get('reset'):
            conn.execute("""
                UPDATE gazette_2027_increments
                SET mapped_grade = '', custom_gross = NULL, include_5pct = 1, note = '', updated_at = CURRENT_TIMESTAMP
                WHERE emp_id_en = ?
            """, (emp_id_en,))
            conn.commit()
            plan = _compute_jan2027_gazette_plan(conn)
            plan['message'] = f'আইডি {emp_id_en} এর কাস্টম পরিবর্তন রিসেট করা হয়েছে।'
            return jsonify(plan)

        existing = conn.execute("SELECT * FROM gazette_2027_increments WHERE emp_id_en = ?", (emp_id_en,)).fetchone()
        cur_grade = existing['mapped_grade'] if existing else ''
        cur_custom = existing['custom_gross'] if existing else None
        cur_inc5 = existing['include_5pct'] if existing else 1
        cur_note = existing['note'] if existing else ''

        if 'mapped_grade' in data:
            mg = str(data.get('mapped_grade') or '').strip()
            cur_grade = mg if mg in GAZETTE_2026_MAP else ''
        if 'custom_gross' in data:
            cg = data.get('custom_gross')
            if cg is None or str(cg).strip() == '':
                cur_custom = None
            else:
                cur_custom = max(0.0, float(cg))
        if 'include_5pct' in data:
            cur_inc5 = 1 if data.get('include_5pct') else 0
        if 'note' in data:
            cur_note = str(data.get('note') or '').strip()

        conn.execute("""
            INSERT INTO gazette_2027_increments (emp_id_en, mapped_grade, custom_gross, include_5pct, note, updated_at)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(emp_id_en) DO UPDATE SET
                mapped_grade = excluded.mapped_grade,
                custom_gross = excluded.custom_gross,
                include_5pct = excluded.include_5pct,
                note = excluded.note,
                updated_at = CURRENT_TIMESTAMP
        """, (emp_id_en, cur_grade, cur_custom, cur_inc5, cur_note))
        conn.commit()
        plan = _compute_jan2027_gazette_plan(conn)
        plan['message'] = f'আইডি {emp_id_en} এর জানুয়ারী ২০২৭ ইনক্রিমেন্ট আপডেট সংরক্ষিত হয়েছে।'
        return jsonify(plan)
    finally:
        conn.close()


@app.route('/api/gazette-2027-increment/apply', methods=['POST'])
def api_gazette_2027_increment_apply():
    """Apply the verified Jan 2027 Gazette 2026 increment plan to employees table (with auto backup)."""
    data = request.get_json(silent=True) or {}
    if not data.get('confirm'):
        return jsonify({'success': False, 'message': 'নিশ্চিতকরণ (confirm=true) ছাড়া মূল প্রোফাইল পরিবর্তন করা যাবে না।'}), 400

    # Create safety DB snapshot outside git repo before touching employees
    backup_path = ''
    try:
        import shutil
        backup_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'backups'))
        os.makedirs(backup_dir, exist_ok=True)
        ts = bd_now().strftime('%Y-%m-%d_%H-%M-%S')
        backup_path = os.path.join(backup_dir, f'personal_files_PRE_JAN2027_GAZETTE_{ts}.db')
        shutil.copy2(DB_PATH, backup_path)
    except Exception:
        backup_path = ''

    conn = get_db()
    try:
        plan = _compute_jan2027_gazette_plan(conn)
        now_str = bd_now().strftime('%Y-%m-%d %H:%M:%S')
        updated_cnt = 0

        for r in plan['rows']:
            card = r['emp_id_en']
            conn.execute("""
                INSERT INTO gazette_2027_increments (
                    emp_id_en, mapped_grade, custom_gross, include_5pct, note,
                    prev_gross_snapshot, prev_grade_snapshot, applied_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(emp_id_en) DO UPDATE SET
                    mapped_grade = excluded.mapped_grade,
                    prev_gross_snapshot = COALESCE(gazette_2027_increments.prev_gross_snapshot, excluded.prev_gross_snapshot),
                    prev_grade_snapshot = CASE WHEN COALESCE(gazette_2027_increments.prev_grade_snapshot, '') = '' THEN excluded.prev_grade_snapshot ELSE gazette_2027_increments.prev_grade_snapshot END,
                    applied_at = excluded.applied_at,
                    updated_at = CURRENT_TIMESTAMP
            """, (
                card, r['mapped_grade'], r['custom_gross'], 1 if r['include_5pct'] else 0, r['note'],
                r['old_gross'], r['old_grade'], now_str
            ))

            conn.execute("""
                UPDATE employees
                SET grade = ?,
                    gross_salary = ?,
                    increment_pct = ?,
                    increment_effective = ?,
                    gazette_year = '2026'
                WHERE emp_id_en = ?
            """, (
                r['mapped_grade'],
                r['final_new_gross'],
                r['increase_pct'],
                'জানুয়ারী, ২০২৭',
                card
            ))
            updated_cnt += 1

        conn.commit()
        new_plan = _compute_jan2027_gazette_plan(conn)
        new_plan['updated_count'] = updated_cnt
        new_plan['backup_path'] = backup_path
        new_plan['message'] = f'✅ সফলভাবে {updated_cnt} জন কর্মীর মূল প্রোফাইল জানুয়ারী ২০২৭ (গেজেট ২০২৬) অনুযায়ী আপডেট করা হয়েছে!'
        return jsonify(new_plan)
    finally:
        conn.close()


@app.route('/api/gazette-2027-increment/export-excel', methods=['GET'])
def api_gazette_2027_increment_excel():
    """Export styled 2-sheet Excel workbook for MD/HR approval of Jan 2027 Gazette 2026 Increment."""
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.utils import get_column_letter

    conn = get_db()
    try:
        plan = _compute_jan2027_gazette_plan(conn)
    finally:
        conn.close()

    wb = openpyxl.Workbook()
    thin = Side(style='thin', color='CBD5E1')
    border_all = Border(left=thin, right=thin, top=thin, bottom=thin)
    hdr_fill = PatternFill('solid', fgColor='0F172A')
    sub_fill = PatternFill('solid', fgColor='0F766E')
    tot_fill = PatternFill('solid', fgColor='DCFCE7')
    zebra_fill = PatternFill('solid', fgColor='F8FAFC')
    hdr_font = Font(name='Calibri', size=10, bold=True, color='FFFFFF')
    title_font = Font(name='Calibri', size=14, bold=True, color='0F172A')
    bold_font = Font(name='Calibri', size=10, bold=True, color='0F172A')
    norm_font = Font(name='Calibri', size=10, color='1E293B')

    # --- SHEET 1: Executive Section Summary ---
    ws1 = wb.active
    ws1.title = 'Executive Summary'
    ws1.merge_cells('A1:H1')
    ws1['A1'] = 'FAIR POLY LTD. — JANUARY 2027 GAZETTE 2026 INCREMENT & SALARY ADJUSTMENT SUMMARY'
    ws1['A1'].font = title_font
    ws1['A1'].alignment = Alignment(horizontal='center', vertical='center')
    ws1.row_dimensions[1].height = 28

    ws1.merge_cells('A2:H2')
    ws1['A2'] = 'Bangladesh Gazette (Dec 12, 2026) | Effective: 01 January 2027 | Formula: 5% Basic Increment (>=1 Yr, Clause 13) + MAX(2026 Grade Min, Pre-Inc + 2,000 Tk, Clause 4) | Allowances: Med 1,000 + TA 730 + Food 1,500 = 3,230 Tk'
    ws1['A2'].font = Font(name='Calibri', size=9.5, italic=True, color='334155')
    ws1['A2'].alignment = Alignment(horizontal='center', vertical='center')
    ws1.row_dimensions[2].height = 20

    s_headers = ['SL', 'Section', 'Employees', '>=1 Yr (5%)', 'Current Gross (Dec 2026)', 'New Gross (Jan 2027)', 'Monthly Increase (+Tk)', 'Increase (%)']
    ws1.append([])
    ws1.append(s_headers)
    for c_idx in range(1, 9):
        cell = ws1.cell(row=4, column=c_idx)
        cell.fill = sub_fill
        cell.font = hdr_font
        cell.alignment = Alignment(horizontal='center', vertical='center')
        cell.border = border_all
    ws1.row_dimensions[4].height = 24

    for idx, s in enumerate(plan['sections'], 1):
        r_idx = 4 + idx
        ws1.append([idx, s['section'], s['count'], s['eligible_5pct'], s['current_gross'], s['new_gross'], s['increase'], s['increase_pct'] / 100.0])
        for c_idx in range(1, 9):
            cell = ws1.cell(row=r_idx, column=c_idx)
            cell.font = norm_font
            cell.border = border_all
            if idx % 2 == 0:
                cell.fill = zebra_fill
            if c_idx in (5, 6, 7):
                cell.number_format = '#,##0'
                cell.alignment = Alignment(horizontal='right')
            elif c_idx == 8:
                cell.number_format = '0.00%'
                cell.alignment = Alignment(horizontal='right')
            elif c_idx in (1, 3, 4):
                cell.alignment = Alignment(horizontal='center')

    sm = plan['summary']
    t_row = 5 + len(plan['sections'])
    ws1.append(['', 'GRAND TOTAL (PRE-DEC 2026)', sm['total_employees'], sm['eligible_5pct_count'], sm['current_total_gross'], sm['new_total_gross'], sm['total_increase'], sm['total_increase_pct'] / 100.0])
    for c_idx in range(1, 9):
        cell = ws1.cell(row=t_row, column=c_idx)
        cell.fill = tot_fill
        cell.font = bold_font
        cell.border = border_all
        if c_idx in (5, 6, 7):
            cell.number_format = '#,##0'
            cell.alignment = Alignment(horizontal='right')
        elif c_idx == 8:
            cell.number_format = '0.00%'
            cell.alignment = Alignment(horizontal='right')
        elif c_idx in (1, 3, 4):
            cell.alignment = Alignment(horizontal='center')

    for col_i, w in enumerate([6, 22, 12, 13, 22, 22, 20, 14], 1):
        ws1.column_dimensions[get_column_letter(col_i)].width = w

    # --- SHEET 2: Detailed Employee Plan (All 103) ---
    ws2 = wb.create_sheet('Jan 2027 Increment Plan')
    ws2.merge_cells('A1:V1')
    ws2['A1'] = 'FAIR POLY LTD. — EMPLOYEE-WISE JANUARY 2027 GAZETTE 2026 INCREMENT & SALARY ADJUSTMENT SHEET'
    ws2['A1'].font = title_font
    ws2['A1'].alignment = Alignment(horizontal='center', vertical='center')
    ws2.row_dimensions[1].height = 26

    headers = [
        'SL', 'Card No', 'Employee Name', 'Section', 'Designation', 'Joining Date',
        'Service (Yrs)', '5% Eligible', 'Old Grade', 'Current Gross (Dec 26)', 'Pre-Inc Gross (5%)',
        '2026 Grade', '2026 Min', 'New Basic', 'New H/Rent (50%)', 'Med', 'TA', 'Food',
        'New Gross (Jan 27)', 'Increase (+Tk)', 'Inc (%)', 'New OT Rate'
    ]
    ws2.append(headers)
    for c_idx in range(1, len(headers) + 1):
        cell = ws2.cell(row=2, column=c_idx)
        cell.fill = hdr_fill
        cell.font = hdr_font
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        cell.border = border_all
    ws2.row_dimensions[2].height = 28
    ws2.freeze_panes = 'D3'

    for idx, r in enumerate(plan['rows'], 1):
        row_num = 2 + idx
        ws2.append([
            idx, r['emp_id_en'], r['name_en'] or r['name_bn'], r['section_en'], r['designation_en'],
            r['joining_date_en'], r['service_years'], 'Yes' if r['eligible_5pct'] else 'No (<1y)',
            r['old_grade'], r['old_gross'], r['pre_inc_gross'],
            r['mapped_grade'], r['grade_min_2026'], r['new_basic'], r['new_hr'],
            r['new_med'], r['new_ta'], r['new_food'],
            r['final_new_gross'], r['increase_amount'], r['increase_pct'] / 100.0, r['new_ot_rate']
        ])
        for c_idx in range(1, len(headers) + 1):
            cell = ws2.cell(row=row_num, column=c_idx)
            cell.font = norm_font
            cell.border = border_all
            if idx % 2 == 0:
                cell.fill = zebra_fill
            if c_idx in (10, 11, 13, 14, 15, 16, 17, 18, 19, 20):
                cell.number_format = '#,##0'
                cell.alignment = Alignment(horizontal='right')
            elif c_idx == 21:
                cell.number_format = '0.0%'
                cell.alignment = Alignment(horizontal='right')
            elif c_idx == 22:
                cell.number_format = '0.00'
                cell.alignment = Alignment(horizontal='right')
            elif c_idx in (1, 2, 6, 7, 8, 9, 12):
                cell.alignment = Alignment(horizontal='center')
            if c_idx == 19:
                cell.font = bold_font

    tot_r2 = 3 + len(plan['rows'])
    ws2.append([
        '', '', 'GRAND TOTAL', '', '', '', '', '', '',
        sm['current_total_gross'], '', '', '', sm['new_total_basic'], '', '', '', '',
        sm['new_total_gross'], sm['total_increase'], sm['total_increase_pct'] / 100.0, ''
    ])
    for c_idx in range(1, len(headers) + 1):
        cell = ws2.cell(row=tot_r2, column=c_idx)
        cell.fill = tot_fill
        cell.font = bold_font
        cell.border = border_all
        if c_idx in (10, 14, 19, 20):
            cell.number_format = '#,##0'
            cell.alignment = Alignment(horizontal='right')
        elif c_idx == 21:
            cell.number_format = '0.00%'
            cell.alignment = Alignment(horizontal='right')

    col_widths = [5, 9, 24, 15, 22, 12, 10, 10, 10, 14, 14, 14, 11, 11, 11, 8, 8, 8, 15, 13, 9, 11]
    for col_i, w in enumerate(col_widths, 1):
        ws2.column_dimensions[get_column_letter(col_i)].width = w

    out = io.BytesIO()
    wb.save(out)
    out.seek(0)
    return send_file(
        out,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        as_attachment=True,
        download_name='Fair_Poly_Jan2027_Gazette2026_Increment_Plan.xlsx'
    )


def open_browser(port=5050):
    try:
        webbrowser.open(f'http://127.0.0.1:{port}')
    except Exception:
        pass

# Start background auto-sync worker automatically when server runs locally
start_zk_auto_sync_once()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5050))
    if not os.environ.get('RENDER'):
        threading.Timer(1.2, lambda: open_browser(port)).start()
    print("=======================================================")
    print(" Fair Poly Ltd. - HR Personal File System Running")
    print(f" Access Web App: http://127.0.0.1:{port}")
    print(" Press Ctrl+C in this window to stop the server")
    print("=======================================================")
    app.run(host='0.0.0.0', port=port, debug=False)

