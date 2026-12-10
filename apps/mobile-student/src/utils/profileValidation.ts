const pad2 = (n: number) => String(n).padStart(2, '0');

const isValidIsoDate = (iso: string): boolean => {
    const dt = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) return false;
    const [y, mo, d] = iso.split('-').map(Number);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) return false;
    const now = new Date();
    const today = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(now.getUTCDate())}`;
    return iso <= today && y >= 1900;
};

/** Accepts YYYY-MM-DD / DD-MM-YYYY / DD/MM/YYYY / DD.MM.YYYY (past dates only) → ISO date, else null. */
export const parseBirthday = (raw: string): string | null => {
    const v = (raw || '').trim();
    let m: RegExpMatchArray | null;
    if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
        const y = +m[1], mo = +m[2], d = +m[3];
        if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
        const iso = `${y}-${pad2(mo)}-${pad2(d)}`;
        return isValidIsoDate(iso) ? iso : null;
    }
    if ((m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/))) {
        const d = +m[1], mo = +m[2], y = +m[3];
        if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
        const iso = `${y}-${pad2(mo)}-${pad2(d)}`;
        return isValidIsoDate(iso) ? iso : null;
    }
    return null;
};

export const SEX_MAP: Record<string, string> = {
    m: 'Male', f: 'Female', o: 'Other',
    male: 'Male', female: 'Female', other: 'Other',
};

export const normalizeSex = (raw: string): string =>
    SEX_MAP[(raw || '').trim().toLowerCase()] || '';

/** Returns an error message for a field, or '' when the value is acceptable. */
export const FIELD_VALIDATORS: Record<string, (v: string) => string> = {
    semester: (v) => {
        const t = v.trim();
        if (!t) return 'Enter your semester';
        if (!/^\d{1,2}$/.test(t)) return 'Semester must be a number, e.g. 3';
        const s = parseInt(t, 10);
        if (s < 1 || s > 12) return 'Semester must be between 1 and 12';
        return '';
    },
    yearSection: (v) => {
        const t = v.trim().toUpperCase();
        if (!t) return 'Enter year & section';
        if (!/^\d{1,2}(\s?[A-Z]{1,2})?$/.test(t)) return 'e.g. "3 A" or "3A"';
        return '';
    },
    registerNumber: (v) => {
        const t = v.trim();
        if (!t) return 'Enter register number';
        if (!/^[A-Za-z0-9_-]{3,20}$/.test(t)) return '3–20 letters, digits, - or _';
        return '';
    },
    rollNumber: (v) => {
        const t = v.trim();
        if (!t) return 'Enter roll number';
        if (!/^[A-Za-z0-9-]{1,10}$/.test(t)) return 'Letters and digits only';
        return '';
    },
    phoneNumber: (v) => {
        const t = v.trim();
        if (!t) return 'Enter phone number';
        if (!/^\+?[0-9]{7,15}$/.test(t)) return 'Enter a valid phone number';
        return '';
    },
    birthday: (v) => {
        if (!v.trim()) return 'Enter your birthday';
        return parseBirthday(v) ? '' : 'Use DD/MM/YYYY or YYYY-MM-DD';
    },
    sex: (v) => {
        const t = v.trim().toLowerCase();
        if (!t) return 'Enter your sex';
        if (!/^(male|female|other|m|f|o)$/.test(t)) return 'Male, Female or Other';
        return '';
    },
    address: (v) => {
        const t = v.trim();
        if (!t) return 'Enter your address';
        if (t.length < 4) return 'Address is too short';
        if (t.length > 120) return 'Max 120 characters';
        return '';
    },
    bio: (v) => {
        const t = v.trim();
        if (!t) return '';
        if (t.length < 10) return 'Min 10 characters';
        if (t.length > 200) return 'Max 200 characters';
        return '';
    },
    // Profile edit field names (snake_case) — same rules as the wizard.
    register_number: (v) => FIELD_VALIDATORS.registerNumber(v),
    roll_number: (v) => FIELD_VALIDATORS.rollNumber(v),
    year_section: (v) => FIELD_VALIDATORS.yearSection(v),
    phone_number: (v) => FIELD_VALIDATORS.phoneNumber(v),
};
