// ===================================
// 강의실 대여 시스템 - 데이터베이스 (Mock)
// 실제 환경에서는 PostgreSQL/Supabase 등 연동
// 스키마: 강의실_대여_시스템_DB.xlsx 기반
// ===================================

// ─── 로컬 날짜 헬퍼 (YYYY-MM-DD 및 YYYY-MM-DDTHH:mm:ss) ──────────────────────────
function getLocalDateString(d) {
  const date = (d instanceof Date) ? d : new Date(d);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalISOString(d) {
  const date = (d instanceof Date) ? d : new Date(d);
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// ─── 암호화 해시 모듈 (PBKDF2-HMAC-SHA256) ─────────────────────
const PasswordCrypto = (() => {
  const DEFAULT_ITERATIONS = 5000;
  const K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256(bytes) {
    const l = bytes.length;
    const bitLenHi = Math.floor((l * 8) / 0x100000000);
    const bitLenLo = (l * 8) >>> 0;
    const padLen = ((l + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(bytes);
    buf[l] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(padLen - 8, bitLenHi, false);
    dv.setUint32(padLen - 4, bitLenLo, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let off = 0; off < padLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, h0, false); outView.setUint32(4, h1, false);
    outView.setUint32(8, h2, false); outView.setUint32(12, h3, false);
    outView.setUint32(16, h4, false); outView.setUint32(20, h5, false);
    outView.setUint32(24, h6, false); outView.setUint32(28, h7, false);
    return out;
  }

  function hmacSha256(keyBytes, msgBytes) {
    let k = keyBytes;
    if (k.length > 64) k = sha256(k);
    const ipad = new Uint8Array(64 + msgBytes.length);
    const opad = new Uint8Array(64 + 32);
    for (let i = 0; i < 64; i++) {
      const kb = i < k.length ? k[i] : 0;
      ipad[i] = kb ^ 0x36;
      opad[i] = kb ^ 0x5c;
    }
    ipad.set(msgBytes, 64);
    opad.set(sha256(ipad), 64);
    return sha256(opad);
  }

  function pbkdf2Sha256(password, saltBytes, iterations = DEFAULT_ITERATIONS) {
    const pwBytes = new TextEncoder().encode(String(password));
    const msg = new Uint8Array(saltBytes.length + 4);
    msg.set(saltBytes);
    msg[saltBytes.length] = 0;
    msg[saltBytes.length + 1] = 0;
    msg[saltBytes.length + 2] = 0;
    msg[saltBytes.length + 3] = 1;
    let u = hmacSha256(pwBytes, msg);
    const t = new Uint8Array(u);
    for (let i = 2; i <= iterations; i++) {
      u = hmacSha256(pwBytes, u);
      for (let j = 0; j < 32; j++) t[j] ^= u[j];
    }
    return t;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }

  function hexToBytes(hex) {
    const arr = new Uint8Array(hex.length / 2);
    for (let i = 0; i < arr.length; i++) {
      arr[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return arr;
  }

  function randomSaltBytes(len = 16) {
    const arr = new Uint8Array(len);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return arr;
  }

  function timingSafeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  return {
    isValidHash(storedHash) {
      return typeof storedHash === 'string' && /^pbkdf2_sha256\$\d+\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(storedHash);
    },
    hash(password, iterations = DEFAULT_ITERATIONS) {
      const salt = randomSaltBytes(16);
      const dk = pbkdf2Sha256(password, salt, iterations);
      return `pbkdf2_sha256$${iterations}$${bytesToHex(salt)}$${bytesToHex(dk)}`;
    },
    verify(password, storedHash) {
      if (!this.isValidHash(storedHash)) return false;
      const parts = storedHash.split('$');
      const iter = parseInt(parts[1], 10);
      const salt = hexToBytes(parts[2]);
      const expectedHex = parts[3];
      const computedHex = bytesToHex(pbkdf2Sha256(password, salt, iter));
      return timingSafeEqual(computedHex, expectedHex);
    }
  };
})();

// ─── 테이블: Users (사용자) ───────────────────────────────
// id | student_id | password_hash (pbkdf2_sha256) | name | role | source | created_at | password_changed_at
const DEFAULT_USERS = [
  { id: 'u001', student_id: '20210001', password_hash: 'pbkdf2_sha256$5000$e9961a21cb79ada68fb2b3261e08d23c$e9623c60e4a8f1c09c3e14da2380690888d7cbeb987cd50a881ac9923d09d9f7', name: '김민준', role: 'student', source: 'system', created_at: '2024-03-01T09:00:00', password_changed_at: null },
  { id: 'u002', student_id: '20210002', password_hash: 'pbkdf2_sha256$5000$c85473b1948e594fa7e31a93815b65a7$db8ca7fa29554925af6ad09d7a4dfc4b1a29cf14d74df7bda2c0a4e22a6ca2c3', name: '이서연', role: 'student', source: 'system', created_at: '2024-03-01T09:10:00', password_changed_at: null },
  { id: 'u003', student_id: '20200050', password_hash: 'pbkdf2_sha256$5000$6db82f0825c460ec412ddbe421d13cf5$d1cc256a0f38f576b9e238cc9ba45a329b7224d41228a245b0ebc1afb1e9cf9d', name: '박조교', role: 'admin', source: 'system', created_at: '2023-09-01T08:00:00', password_changed_at: null },
  { id: 'u004', student_id: '20220015', password_hash: 'pbkdf2_sha256$5000$9a804810b997c8a344347d128f144eec$de02c24edeb5b6c3232464cd6e71132e365d2ff7bf328873726f3079d2c0af8e', name: '최예나', role: 'student', source: 'system', created_at: '2024-03-05T10:00:00', password_changed_at: null },
  { id: 'u005', student_id: '20230033', password_hash: 'pbkdf2_sha256$5000$16088baa073fc78175c7971cacde90dd$86e3bd836514323dd07f41aafd9736e584e24316b8f47822bf72b6092b008002', name: '정하윤', role: 'student', source: 'system', created_at: '2024-09-01T09:00:00', password_changed_at: null },
];

function loadStoredUsers() {
  try {
    const map = new Map();
    // 1. 시스템 기본 계정 로드
    DEFAULT_USERS.forEach(u => map.set(u.student_id, { ...u }));

    // 2. 초기 CSV 시드 데이터 로드 (중복 시 기존 유지)
    if (Array.isArray(window.INITIAL_STUDENTS_SEED)) {
      window.INITIAL_STUDENTS_SEED.forEach((seed, idx) => {
        if (!seed || !seed.student_id || !PasswordCrypto.isValidHash(seed.password_hash)) return;
        if (!map.has(seed.student_id)) {
          map.set(seed.student_id, {
            id: 'csv_' + seed.student_id,
            student_id: seed.student_id,
            password_hash: seed.password_hash,
            name: seed.name || '',
            role: 'student',
            source: 'csv',
            created_at: '2025-03-01T09:00:00',
            password_changed_at: null
          });
        }
      });
    }

    // 3. 저장소(localStorage) 사용자 병합 (유효한 PBKDF2-SHA256 해시만 수용)
    const raw = localStorage.getItem('custom_users');
    if (raw) {
      const stored = JSON.parse(raw);
      if (Array.isArray(stored)) {
        stored.forEach(u => {
          if (u && u.student_id && PasswordCrypto.isValidHash(u.password_hash)) {
            map.set(u.student_id, u);
          }
        });
      }
    }

    const merged = Array.from(map.values());
    localStorage.setItem('custom_users', JSON.stringify(merged));
    return merged;
  } catch (e) {
    return DEFAULT_USERS.map(u => ({ ...u }));
  }
}

function saveUsersToStorage(users) {
  try {
    localStorage.setItem('custom_users', JSON.stringify(users));
  } catch (e) {
    console.error('Failed to save users', e);
  }
}

// ─── 테이블: Reservations (예약출입 기본값 및 스토리지 연동) ─────
const DEFAULT_RESERVATIONS = [
  {
    reservation_id: 'rv001',
    user_id: 'u001',
    room_id: 'r001',
    start_time: '2026-11-13T10:00:00',
    end_time: '2026-11-13T11:30:00',
    used_equipments: ['업라이트 피아노', '보면대'],
    status: 'in_use',
    purpose: '개인 연습',
    instrument_use: true,
    created_at: '2026-11-13T09:30:00'
  },
  {
    reservation_id: 'rv002',
    user_id: 'u002',
    room_id: 'r002',
    start_time: '2026-11-14T14:00:00',
    end_time: '2026-11-14T17:00:00',
    used_equipments: ['그랜드 피아노', '무선 마이크'],
    status: 'pending',
    purpose: '동아리 발표',
    instrument_use: true,
    created_at: '2026-11-13T10:00:00'
  },
  {
    reservation_id: 'rv003',
    user_id: 'u004',
    room_id: 'r004',
    start_time: '2026-11-14T13:00:00',
    end_time: '2026-11-14T14:30:00',
    used_equipments: ['디지털 피아노', '헤드폰'],
    status: 'pending',
    purpose: '피아노 연습',
    instrument_use: true,
    created_at: '2026-11-13T11:00:00'
  },
  {
    reservation_id: 'rv004',
    user_id: 'u005',
    room_id: 'r501',
    start_time: '2026-11-13T13:00:00',
    end_time: '2026-11-13T14:00:00',
    used_equipments: ['업라이트 피아노'],
    status: 'reserved',
    purpose: '개인 연습',
    instrument_use: true,
    created_at: '2026-11-13T08:00:00'
  },
];

function loadStoredReservations() {
  try {
    const raw = localStorage.getItem('custom_reservations');
    let list = raw ? JSON.parse(raw) : DEFAULT_RESERVATIONS;
    // 현재 시각 기준 status 갱신 및 구버전 r008 -> r501 마이그레이션
    const now = Date.now();
    let updated = false;
    list = list.map(r => {
      let next = r;
      if (next.room_id === 'r008') {
        updated = true;
        next = { ...next, room_id: 'r501' };
      }
      const s = new Date(next.start_time).getTime();
      const e = new Date(next.end_time).getTime();
      if (next.status === 'reserved' && now >= s && now < e) {
        updated = true;
        return { ...next, status: 'in_use' };
      }
      if ((next.status === 'in_use' || next.status === 'reserved') && now >= e) {
        updated = true;
        return { ...next, status: 'completed' };
      }
      return next;
    });
    if (updated || !raw) {
      localStorage.setItem('custom_reservations', JSON.stringify(list));
    }
    return list;
  } catch (e) {
    return DEFAULT_RESERVATIONS;
  }
}

function saveReservationsToStorage(reservations) {
  try {
    localStorage.setItem('custom_reservations', JSON.stringify(reservations));
  } catch (e) {
    console.error('Failed to save reservations', e);
  }
}

// ─── 공간 계층 그룹 (폴더) 및 강의실/연습실 데이터 ─────────────────
const DEFAULT_ROOM_GROUPS = [
  {
    group_id: 'grp_5f_practice',
    title: '5층 연습실',
    location: '5층',
    floor: 5,
    category: 'practice_room',
    description: '5층 1번 연습실부터 18번 연습실까지 총 18개의 개인·소규모 연습 공간입니다.'
  },
  {
    group_id: 'grp_6f_practice',
    title: '6층 연습실',
    location: '6층',
    floor: 6,
    category: 'practice_room',
    description: '6층 1번 연습실부터 18번 연습실까지 총 18개의 개인·소규모 연습 공간입니다.'
  }
];

function buildMiniPracticeRooms(floor, groupId, idPrefix) {
  const list = [];
  for (let n = 1; n <= 18; n++) {
    const numStr = String(n).padStart(2, '0');
    list.push({
      room_id: `${idPrefix}${numStr}`,
      room_name: `${floor}층 ${n}번 연습실`,
      short_name: `${n}번 연습실`,
      location: `${floor}층`,
      floor,
      parent_group_id: groupId,
      category: 'practice_room',
      room_number: n,
      is_active: true,
      requires_approval: false,
      icon: 'piano',
      description: `${floor}층 ${n}번 개인·소규모 악기 연습실입니다.`,
      capacity: 2
    });
  }
  return list;
}

const DEFAULT_ROOMS = [
  {
    room_id: 'r001', room_name: '합주실', location: '1층', floor: 1,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: false,
    icon: 'music', description: '일반 합주 연습을 위한 공간입니다. 업라이트 피아노 및 보면대 등이 구비되어 있습니다.',
    capacity: 20
  },
  {
    room_id: 'r002', room_name: '콘서트홀', location: '1층', floor: 1,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: true,
    icon: 'stage', description: '공연 및 발표를 위한 대형 홀입니다. 조교 사전 승인이 필요합니다.',
    capacity: 200
  },
  {
    room_id: 'r003', room_name: '210호', location: '2층', floor: 2,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: false,
    icon: 'room', description: '이론 강의 및 스터디를 위한 일반 강의실입니다.',
    capacity: 40
  },
  {
    room_id: 'r004', room_name: '디지털 피아노실', location: '2층', floor: 2,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: true,
    icon: 'piano', description: '디지털 피아노 연습실입니다. 조교 사전 승인이 필요합니다.',
    capacity: 10
  },
  {
    room_id: 'r005', room_name: '311호', location: '3층', floor: 3,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: false,
    icon: 'room', description: '이론 강의 및 모임에 적합한 일반 강의실입니다.',
    capacity: 35
  },
  {
    room_id: 'r006', room_name: '국악 합주실', location: '4층', floor: 4,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: false,
    icon: 'drum', description: '국악 합주 연습을 위한 공간입니다.',
    capacity: 15
  },
  {
    room_id: 'r007', room_name: '국악 강의실', location: '4층', floor: 4,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: false,
    icon: 'music', description: '국악 관련 강의 및 실기 연습 공간입니다.',
    capacity: 25
  },
  {
    room_id: 'r009', room_name: '국악 연습실', location: '5층', floor: 5,
    parent_group_id: null, category: 'classroom', room_number: null,
    is_active: true, requires_approval: false,
    icon: 'drum', description: '국악 개인 연습 공간입니다.',
    capacity: 5
  },
  ...buildMiniPracticeRooms(5, 'grp_5f_practice', 'r5'),
  ...buildMiniPracticeRooms(6, 'grp_6f_practice', 'r6'),
];

function loadStoredRooms() {
  try {
    const raw = localStorage.getItem('custom_rooms');
    if (!raw) {
      localStorage.setItem('custom_rooms', JSON.stringify(DEFAULT_ROOMS));
      return DEFAULT_ROOMS.map(r => ({ ...r }));
    }
    const stored = JSON.parse(raw);
    if (!Array.isArray(stored)) return DEFAULT_ROOMS.map(r => ({ ...r }));

    const storedMap = new Map();
    stored.forEach(r => { if (r && r.room_id) storedMap.set(r.room_id, r); });

    // 5층/6층 36개 연습실 계층 스키마로 마이그레이션 및 기존 상태 유지
    const hasHierarchy = storedMap.has('r501') && storedMap.has('r618') && storedMap.get('r501').parent_group_id === 'grp_5f_practice';
    if (hasHierarchy) {
      return stored;
    }

    const migrated = DEFAULT_ROOMS.map(defRoom => {
      const prev = storedMap.get(defRoom.room_id);
      if (prev) {
        return {
          ...defRoom,
          is_active: typeof prev.is_active === 'boolean' ? prev.is_active : defRoom.is_active,
          requires_approval: typeof prev.requires_approval === 'boolean' ? prev.requires_approval : defRoom.requires_approval
        };
      }
      return { ...defRoom };
    });
    localStorage.setItem('custom_rooms', JSON.stringify(migrated));
    return migrated;
  } catch (e) {
    return DEFAULT_ROOMS.map(r => ({ ...r }));
  }
}

function saveRoomsToStorage(rooms) {
  try {
    localStorage.setItem('custom_rooms', JSON.stringify(rooms));
  } catch (e) {
    console.error('Failed to save rooms', e);
  }
}

// ─── 수업 시간표 기본값 및 스토리지 연동 ──────────────────────
const DEFAULT_SCHEDULES = [
  { schedule_id: 'cs001', room_id: 'r003', day_of_week: 1, start_time: '09:00', end_time: '11:00', course_name: '음악이론' },
  { schedule_id: 'cs002', room_id: 'r003', day_of_week: 3, start_time: '13:00', end_time: '15:00', course_name: '화성학' },
  { schedule_id: 'cs003', room_id: 'r005', day_of_week: 2, start_time: '10:00', end_time: '12:00', course_name: '국악개론' },
  { schedule_id: 'cs004', room_id: 'r005', day_of_week: 4, start_time: '14:00', end_time: '16:00', course_name: '합창' },
  { schedule_id: 'cs005', room_id: 'r007', day_of_week: 1, start_time: '11:00', end_time: '13:00', course_name: '국악실기' },
  { schedule_id: 'cs006', room_id: 'r007', day_of_week: 3, start_time: '10:00', end_time: '12:00', course_name: '가야금 기초' },
  { schedule_id: 'cs007', room_id: 'r001', day_of_week: 5, start_time: '09:00', end_time: '11:00', course_name: '오케스트라 실습' },
];

function loadStoredSchedules() {
  try {
    const raw = localStorage.getItem('custom_schedules');
    return raw ? JSON.parse(raw) : DEFAULT_SCHEDULES;
  } catch (e) {
    return DEFAULT_SCHEDULES;
  }
}

function saveSchedulesToStorage(schedules) {
  try {
    localStorage.setItem('custom_schedules', JSON.stringify(schedules));
  } catch (e) {
    console.error('Failed to save schedules', e);
  }
}

function buildMiniPracticeEquipment() {
  const items = [];
  [5, 6].forEach(floor => {
    const prefix = floor === 5 ? 'r5' : 'r6';
    for (let n = 1; n <= 18; n++) {
      const roomId = `${prefix}${String(n).padStart(2, '0')}`;
      items.push(
        { equipment_id: `e_${roomId}_1`, room_id: roomId, name: '업라이트 피아노', quantity: 1, status: 'good' },
        { equipment_id: `e_${roomId}_2`, room_id: roomId, name: '보면대', quantity: 1, status: 'good' },
        { equipment_id: `e_${roomId}_3`, room_id: roomId, name: '의자', quantity: 2, status: 'good' }
      );
    }
  });
  return items;
}

const DB = {
  users: loadStoredUsers(),
  room_groups: DEFAULT_ROOM_GROUPS,
  rooms: loadStoredRooms(),

  // ─── 테이블: Equipment (교구비품) ───────────────────────
  // equipment_id | room_id(FK) | name | quantity | status
  equipment: [
    // 합주실 (r001)
    { equipment_id: 'e001', room_id: 'r001', name: '업라이트 피아노', quantity: 1, status: 'good' },
    { equipment_id: 'e002', room_id: 'r001', name: '보면대', quantity: 10, status: 'good' },
    { equipment_id: 'e003', room_id: 'r001', name: '의자', quantity: 20, status: 'good' },
    { equipment_id: 'e004', room_id: 'r001', name: '칠판', quantity: 1, status: 'good' },
    // 콘서트홀 (r002)
    { equipment_id: 'e005', room_id: 'r002', name: '그랜드 피아노', quantity: 1, status: 'good' },
    { equipment_id: 'e006', room_id: 'r002', name: '무선 마이크', quantity: 4, status: 'good' },
    { equipment_id: 'e007', room_id: 'r002', name: '빔 프로젝터', quantity: 1, status: 'good' },
    { equipment_id: 'e008', room_id: 'r002', name: '음향 시스템', quantity: 1, status: 'good' },
    { equipment_id: 'e009', room_id: 'r002', name: '조명 장비', quantity: 1, status: 'good' },
    // 210호 (r003)
    { equipment_id: 'e010', room_id: 'r003', name: '칠판', quantity: 1, status: 'good' },
    { equipment_id: 'e011', room_id: 'r003', name: '빔 프로젝터', quantity: 1, status: 'good' },
    { equipment_id: 'e012', room_id: 'r003', name: '의자', quantity: 40, status: 'good' },
    // 디지털 피아노실 (r004)
    { equipment_id: 'e013', room_id: 'r004', name: '디지털 피아노', quantity: 8, status: 'good' },
    { equipment_id: 'e014', room_id: 'r004', name: '헤드폰', quantity: 8, status: 'good' },
    // 311호 (r005)
    { equipment_id: 'e015', room_id: 'r005', name: '칠판', quantity: 1, status: 'good' },
    { equipment_id: 'e016', room_id: 'r005', name: '빔 프로젝터', quantity: 1, status: 'good' },
    // 국악 합주실 (r006)
    { equipment_id: 'e017', room_id: 'r006', name: '장구', quantity: 5, status: 'good' },
    { equipment_id: 'e018', room_id: 'r006', name: '북', quantity: 3, status: 'good' },
    { equipment_id: 'e019', room_id: 'r006', name: '칠판', quantity: 1, status: 'good' },
    // 국악 강의실 (r007)
    { equipment_id: 'e020', room_id: 'r007', name: '칠판', quantity: 1, status: 'good' },
    { equipment_id: 'e021', room_id: 'r007', name: '보면대', quantity: 8, status: 'good' },
    // 국악 연습실 (r009)
    { equipment_id: 'e024', room_id: 'r009', name: '장구', quantity: 1, status: 'good' },
    { equipment_id: 'e025', room_id: 'r009', name: '보면대', quantity: 2, status: 'good' },
    // 5층/6층 미니 연습실 36개 교구비품
    ...buildMiniPracticeEquipment(),
  ],

  // ─── 테이블: Reservations (예약출입) ────────────────────
  reservations: loadStoredReservations(),

  // ─── 수업 시간표 ─────────────────────────────────────────
  class_schedules: loadStoredSchedules(),
};

// ─── 세션 관리 ─────────────────────────────────────────────
const Session = {
  get currentUser() {
    const raw = sessionStorage.getItem('current_user');
    return raw ? JSON.parse(raw) : null;
  },
  set currentUser(user) {
    if (user) {
      const safeUser = {
        id: user.id,
        student_id: user.student_id,
        name: user.name || '',
        role: user.role,
        source: user.source || 'system',
        created_at: user.created_at,
        password_changed_at: user.password_changed_at || null
      };
      sessionStorage.setItem('current_user', JSON.stringify(safeUser));
    } else {
      sessionStorage.removeItem('current_user');
    }
  },
  isLoggedIn() { return !!this.currentUser; },
  isAdmin() { return this.currentUser?.role === 'admin'; },
  logout() {
    this.currentUser = null;
    const isPages = window.location.pathname.includes('/pages/') || window.location.pathname.includes('\\pages\\');
    window.location.href = isPages ? '../index.html' : 'index.html';
  }
};

// ─── 인증 및 계정 관리 ───────────────────────────────────────
const Auth = {
  // 자체 회원가입 비활성화 (관리자 또는 CSV 일괄 등록만 허용)
  register() {
    return {
      success: false,
      status: 403,
      error: '자체 회원가입이 비활성화되어 있습니다. 관리자(조교)에게 계정 발급을 요청하세요.'
    };
  },

  login(student_id, password) {
    const trimmedId = (student_id || '').trim();
    if (!trimmedId || !password) {
      return { success: false, error: '학번과 비밀번호를 모두 입력해 주세요.' };
    }
    const user = DB.users.find(u => u.student_id === trimmedId);
    if (!user) return { success: false, error: '등록되지 않은 학번입니다.' };
    if (!PasswordCrypto.verify(password, user.password_hash)) {
      return { success: false, error: '비밀번호가 올바르지 않습니다.' };
    }
    Session.currentUser = user;
    return { success: true, user: Session.currentUser };
  },

  // 관리자 전용: 개별 학생 계정 생성
  adminCreateStudent({ student_id, password, name = '', duplicateMode = 'error' }) {
    if (!Session.isAdmin()) {
      return { success: false, status: 403, error: '관리자만 학생 계정을 생성할 수 있습니다.' };
    }
    const trimmedId = (student_id || '').trim();
    const trimmedName = (name || '').trim();
    if (!/^\d{6,12}$/.test(trimmedId)) {
      return { success: false, error: '학생 ID는 6~12자리 숫자여야 합니다. (예: 2025001, 20250142)' };
    }
    if (!/^(?=.*[a-zA-Z])(?=.*\d)\S{6,32}$/.test(password || '')) {
      return { success: false, error: '초기 비밀번호는 공백 없이 6~32자 영문과 숫자 조합이어야 합니다.' };
    }

    const existing = DB.users.find(u => u.student_id === trimmedId);
    if (existing) {
      if (existing.role === 'admin') {
        return { success: false, error: '관리자 계정은 덮어쓸 수 없습니다.' };
      }
      if (duplicateMode === 'overwrite') {
        existing.password_hash = PasswordCrypto.hash(password);
        if (trimmedName) existing.name = trimmedName;
        existing.password_changed_at = null;
        existing.source = 'admin';
        saveUsersToStorage(DB.users);
        return { success: true, action: 'overwritten', user: existing };
      }
      if (duplicateMode === 'skip') {
        return { success: true, action: 'skipped', user: existing };
      }
      return { success: false, error: `이미 존재하는 학생 ID(${trimmedId})입니다.` };
    }

    const newUser = {
      id: 'u_' + trimmedId + '_' + Date.now(),
      student_id: trimmedId,
      password_hash: PasswordCrypto.hash(password),
      name: trimmedName,
      role: 'student',
      source: 'admin',
      created_at: toLocalISOString(new Date()),
      password_changed_at: null
    };
    DB.users.push(newUser);
    saveUsersToStorage(DB.users);
    return { success: true, action: 'created', user: newUser };
  },

  // 로그인 상태 사용자 본인 비밀번호 변경
  changePassword(currentPassword, newPassword, confirmPassword) {
    if (!Session.isLoggedIn()) {
      return { success: false, status: 401, error: '로그인된 사용자만 비밀번호를 변경할 수 있습니다.' };
    }
    if (!currentPassword || !newPassword || !confirmPassword) {
      return { success: false, error: '현재 비밀번호와 새 비밀번호를 모두 입력해 주세요.' };
    }
    if (newPassword !== confirmPassword) {
      return { success: false, error: '새 비밀번호와 새 비밀번호 확인이 일치하지 않습니다.' };
    }
    if (!/^(?=.*[a-zA-Z])(?=.*\d)\S{8,32}$/.test(newPassword)) {
      return { success: false, error: '새 비밀번호는 공백 없이 8~32자이며 영문과 숫자를 포함해야 합니다.' };
    }
    if (currentPassword === newPassword) {
      return { success: false, error: '새 비밀번호는 현재 비밀번호와 다르게 설정해 주세요.' };
    }

    const current = Session.currentUser;
    const user = DB.users.find(u => u.id === current.id || u.student_id === current.student_id);
    if (!user) {
      return { success: false, error: '사용자 정보를 찾을 수 없습니다.' };
    }
    if (!PasswordCrypto.verify(currentPassword, user.password_hash)) {
      return { success: false, error: '현재 비밀번호가 일치하지 않습니다.' };
    }

    user.password_hash = PasswordCrypto.hash(newPassword);
    user.password_changed_at = toLocalISOString(new Date());
    saveUsersToStorage(DB.users);
    Session.currentUser = user;
    return { success: true };
  },

  requireLogin() {
    if (!Session.isLoggedIn()) {
      window.location.href = '../index.html';
      return false;
    }
    return true;
  },

  requireAdmin() {
    if (!Session.isAdmin()) {
      showToast('관리자만 접근할 수 있습니다.', 'error');
      window.location.href = 'home.html';
      return false;
    }
    return true;
  }
};

// ─── CSV 학생 계정 일괄 임포트 및 시드 ─────────────────────────
const CSVImporter = {
  stripQuotes(val) {
    const s = (val || '').trim();
    if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
      return s.slice(1, -1).replace(/""/g, '"').trim();
    }
    return s;
  },

  parseCSV(csvText) {
    const clean = (csvText || '').replace(/^\uFEFF/, '');
    const lines = clean.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      return { success: false, error: 'CSV 파일에 헤더와 최소 1개 이상의 데이터 행이 필요합니다.' };
    }

    const headerCols = lines[0].split(',').map(c => this.stripQuotes(c));
    const col0 = headerCols[0] || '';
    const col1 = headerCols[1] || '';
    const validHeader = (
      (col0 === '학생 ID' || col0.toLowerCase() === 'student_id' || col0 === '학번') &&
      (col1 === '비밀번호' || col1.toLowerCase() === 'password')
    );
    if (!validHeader) {
      return {
        success: false,
        error: `CSV 헤더 형식이 올바르지 않습니다. 첫 번째 행은 "학생 ID,비밀번호"여야 합니다. (감지된 헤더: ${headerCols.join(',')})`
      };
    }

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => this.stripQuotes(c));
      rows.push({
        rowNumber: i + 1,
        student_id: cols[0] || '',
        password: cols[1] || '',
        name: cols[2] || ''
      });
    }
    return { success: true, rows };
  },

  importCSV(csvText, { duplicateMode = 'skip', requireAdmin = true } = {}) {
    if (requireAdmin && !Session.isAdmin()) {
      return { success: false, status: 403, error: '관리자만 CSV 일괄 등록을 실행할 수 있습니다.' };
    }

    const parsed = this.parseCSV(csvText);
    if (!parsed.success) {
      return { success: false, error: parsed.error };
    }

    const report = {
      total: parsed.rows.length,
      inserted: 0,
      updated: 0,
      skipped: 0,
      errorCount: 0,
      errors: []
    };

    const seenInFile = new Set();

    for (const row of parsed.rows) {
      if (!/^\d{6,12}$/.test(row.student_id)) {
        report.errorCount++;
        report.errors.push({ row: row.rowNumber, student_id: row.student_id || '(빈 값)', reason: '학생 ID는 6~12자리 숫자여야 합니다.' });
        continue;
      }
      if (!/^[a-z0-9]{6,32}$/.test(row.password)) {
        report.errorCount++;
        report.errors.push({ row: row.rowNumber, student_id: row.student_id, reason: '초기 비밀번호는 6~32자리 영문 소문자+숫자 조합이어야 합니다.' });
        continue;
      }

      if (seenInFile.has(row.student_id) && duplicateMode === 'skip') {
        report.skipped++;
        continue;
      }
      seenInFile.add(row.student_id);

      const existing = DB.users.find(u => u.student_id === row.student_id);
      if (existing) {
        if (existing.role === 'admin') {
          report.errorCount++;
          report.errors.push({ row: row.rowNumber, student_id: row.student_id, reason: '관리자 계정은 CSV로 덮어쓸 수 없습니다.' });
          continue;
        }
        if (duplicateMode === 'overwrite') {
          existing.password_hash = PasswordCrypto.hash(row.password);
          if (row.name) existing.name = row.name;
          existing.password_changed_at = null;
          existing.source = 'csv';
          report.updated++;
        } else {
          report.skipped++;
        }
      } else {
        DB.users.push({
          id: 'csv_' + row.student_id,
          student_id: row.student_id,
          password_hash: PasswordCrypto.hash(row.password),
          name: row.name || '',
          role: 'student',
          source: 'csv',
          created_at: toLocalISOString(new Date()),
          password_changed_at: null
        });
        report.inserted++;
      }
    }

    saveUsersToStorage(DB.users);
    return { success: true, report };
  },

  async fetchAndImportDefaultCSV({ duplicateMode = 'skip', requireAdmin = false } = {}) {
    const isPages = window.location.pathname.includes('/pages/') || window.location.pathname.includes('\\pages\\');
    const csvUrl = isPages ? '../data/students.csv' : 'data/students.csv';
    try {
      const res = await fetch(csvUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      return this.importCSV(text, { duplicateMode, requireAdmin });
    } catch (err) {
      // file:// 환경에서는 fetch가 CORS로 차단될 수 있으므로 사전 해싱된 시드 사용
      if (Array.isArray(window.INITIAL_STUDENTS_SEED)) {
        const report = {
          total: window.INITIAL_STUDENTS_SEED.length,
          inserted: 0,
          updated: 0,
          skipped: 0,
          errorCount: 0,
          errors: []
        };
        window.INITIAL_STUDENTS_SEED.forEach(seed => {
          if (!seed || !seed.student_id || !PasswordCrypto.isValidHash(seed.password_hash)) {
            report.errorCount++;
            return;
          }
          const existing = DB.users.find(u => u.student_id === seed.student_id);
          if (existing) {
            if (existing.role === 'admin') {
              report.errorCount++;
            } else if (duplicateMode === 'overwrite') {
              existing.password_hash = seed.password_hash;
              existing.password_changed_at = null;
              existing.source = 'csv';
              report.updated++;
            } else {
              report.skipped++;
            }
          } else {
            DB.users.push({
              id: 'csv_' + seed.student_id,
              student_id: seed.student_id,
              password_hash: seed.password_hash,
              name: seed.name || '',
              role: 'student',
              source: 'csv',
              created_at: toLocalISOString(new Date()),
              password_changed_at: null
            });
            report.inserted++;
          }
        });
        saveUsersToStorage(DB.users);
        return { success: true, report, usedFallbackSeed: true };
      }
      return { success: false, error: '기본 CSV 파일을 불러올 수 없습니다. 파일을 직접 선택해 업로드해 주세요.' };
    }
  },

  generateInitialPassword() {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    const digits = '0123456789';
    const arr = new Uint32Array(8);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < 8; i++) arr[i] = Math.floor(Math.random() * 100000);
    }
    const out = [];
    out.push(letters[arr[0] % letters.length]);
    out.push(digits[arr[1] % digits.length]);
    for (let i = 2; i < 8; i++) out.push(chars[arr[i] % chars.length]);
    // 셔플
    for (let i = out.length - 1; i > 0; i--) {
      const j = arr[i] % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out.join('');
  }
};

// HTTP 환경에서 실행 시 data/students.csv를 백그라운드로 동기화(신규 학생만 추가, 기존 계정 보존)
if (window.location.protocol.startsWith('http')) {
  document.addEventListener('DOMContentLoaded', () => {
    CSVImporter.fetchAndImportDefaultCSV({ duplicateMode: 'skip', requireAdmin: false });
  });
}

// ─── 수업 시간표 CSV 일괄 등록 및 내보내기 ───────────────────────
const ScheduleCSV = {
  splitCsvLine(line) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  },

  resolveRoom(token) {
    const norm = (token || '').trim().replace(/\s+/g, '').toLowerCase();
    if (!norm) return null;
    return DB.rooms.find(r => {
      const id = r.room_id.toLowerCase();
      const name = r.room_name.replace(/\s+/g, '').toLowerCase();
      const locName = (r.location + r.room_name).replace(/\s+/g, '').toLowerCase();
      return norm === id || norm === name || norm === locName;
    }) || null;
  },

  parseDay(token) {
    const t = (token || '').trim().replace(/요일$/, '');
    const map = { '일': 0, '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6 };
    return Object.prototype.hasOwnProperty.call(map, t) ? map[t] : null;
  },

  normalizeTime(token) {
    const m = (token || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  },

  parseCSV(csvText) {
    const clean = (csvText || '').replace(/^\uFEFF/, '');
    const lines = clean.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      return { success: false, error: 'CSV 파일에 헤더와 최소 1개 이상의 수업 행이 필요합니다.' };
    }

    const header = this.splitCsvLine(lines[0]).map(c => c.replace(/\s+/g, '').toLowerCase());
    const okHeader = (
      ['강의실', '강의실명', 'room', 'room_id', 'room_name'].includes(header[0] || '') &&
      ['요일', 'day', 'day_of_week'].includes(header[1] || '') &&
      ['시작시간', 'start', 'start_time'].includes(header[2] || '') &&
      ['종료시간', 'end', 'end_time'].includes(header[3] || '') &&
      ['수업명', '과목명', 'course', 'course_name'].includes(header[4] || '')
    );

    if (!okHeader) {
      return {
        success: false,
        error: 'CSV 헤더 형식이 올바르지 않습니다. 첫 행은 "강의실,요일,시작 시간,종료 시간,수업명"이어야 합니다.'
      };
    }

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = this.splitCsvLine(lines[i]);
      rows.push({
        rowNumber: i + 1,
        roomToken: cols[0] || '',
        dayToken: cols[1] || '',
        startToken: cols[2] || '',
        endToken: cols[3] || '',
        courseName: cols[4] || ''
      });
    }
    return { success: true, rows };
  },

  importCSV(csvText, { duplicateMode = 'skip', requireAdmin = true } = {}) {
    if (requireAdmin && !Session.isAdmin()) {
      return { success: false, status: 403, error: '관리자만 수업 시간표 CSV 일괄 등록을 실행할 수 있습니다.' };
    }

    const parsed = this.parseCSV(csvText);
    if (!parsed.success) {
      return { success: false, error: parsed.error };
    }

    const report = {
      total: parsed.rows.length,
      inserted: 0,
      updated: 0,
      skipped: 0,
      errorCount: 0,
      errors: []
    };

    for (const row of parsed.rows) {
      const room = this.resolveRoom(row.roomToken);
      if (!room) {
        report.errorCount++;
        report.errors.push({ row: row.rowNumber, label: row.roomToken || '(빈 값)', reason: '존재하지 않는 강의실/연습실입니다.' });
        continue;
      }
      const dow = this.parseDay(row.dayToken);
      if (dow === null) {
        report.errorCount++;
        report.errors.push({ row: row.rowNumber, label: row.roomToken, reason: `요일 형식이 올바르지 않습니다 (${row.dayToken}).` });
        continue;
      }
      const start = this.normalizeTime(row.startToken);
      const end = this.normalizeTime(row.endToken);
      if (!start || !end || start >= end) {
        report.errorCount++;
        report.errors.push({ row: row.rowNumber, label: row.roomToken, reason: '시작/종료 시간(HH:MM)이 올바르지 않습니다.' });
        continue;
      }
      if (!row.courseName) {
        report.errorCount++;
        report.errors.push({ row: row.rowNumber, label: row.roomToken, reason: '수업명이 비어 있습니다.' });
        continue;
      }

      const overlapping = DB.class_schedules.filter(cs =>
        cs.room_id === room.room_id &&
        cs.day_of_week === dow &&
        start < cs.end_time &&
        end > cs.start_time
      );

      if (overlapping.length > 0) {
        if (duplicateMode === 'overwrite') {
          DB.class_schedules = DB.class_schedules.filter(cs => !overlapping.includes(cs));
          DB.class_schedules.push({
            schedule_id: 'cs_' + Date.now() + '_' + row.rowNumber,
            room_id: room.room_id,
            day_of_week: dow,
            start_time: start,
            end_time: end,
            course_name: row.courseName
          });
          report.updated++;
        } else {
          report.skipped++;
        }
      } else {
        DB.class_schedules.push({
          schedule_id: 'cs_' + Date.now() + '_' + row.rowNumber,
          room_id: room.room_id,
          day_of_week: dow,
          start_time: start,
          end_time: end,
          course_name: row.courseName
        });
        report.inserted++;
      }
    }

    saveSchedulesToStorage(DB.class_schedules);
    return { success: true, report };
  },

  csvEscape(val) {
    const s = String(val ?? '');
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  },

  exportCSV({ requireAdmin = true } = {}) {
    if (requireAdmin && !Session.isAdmin()) {
      return { success: false, status: 403, error: '관리자만 수업 시간표를 내보낼 수 있습니다.' };
    }
    const dayMap = ['일', '월', '화', '수', '목', '금', '토'];
    const sorted = [...DB.class_schedules].sort((a, b) =>
      a.room_id.localeCompare(b.room_id) ||
      a.day_of_week - b.day_of_week ||
      a.start_time.localeCompare(b.start_time)
    );
    const lines = ['강의실,요일,시작 시간,종료 시간,수업명'];
    sorted.forEach(cs => {
      const room = Room.getById(cs.room_id);
      const roomName = room ? room.room_name : cs.room_id;
      lines.push([
        this.csvEscape(roomName),
        this.csvEscape(dayMap[cs.day_of_week] ?? cs.day_of_week),
        this.csvEscape(cs.start_time),
        this.csvEscape(cs.end_time),
        this.csvEscape(cs.course_name)
      ].join(','));
    });
    return { success: true, csv: '\uFEFF' + lines.join('\r\n') };
  },

  getTemplateCSV() {
    const lines = [
      '강의실,요일,시작 시간,종료 시간,수업명',
      '210호,월,09:00,11:00,음악이론',
      '311호,수,13:00,15:00,시창청음',
      '합주실,금,15:00,17:00,실내악 앙상블'
    ];
    return '\uFEFF' + lines.join('\r\n');
  },

  async fetchAndImportDefaultCSV({ duplicateMode = 'skip', requireAdmin = true } = {}) {
    if (requireAdmin && !Session.isAdmin()) {
      return { success: false, status: 403, error: '관리자만 수업 시간표 CSV 일괄 등록을 실행할 수 있습니다.' };
    }
    const isPages = window.location.pathname.includes('/pages/') || window.location.pathname.includes('\\pages\\');
    const csvUrl = isPages ? '../data/schedules.csv' : 'data/schedules.csv';
    try {
      const res = await fetch(csvUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      return this.importCSV(text, { duplicateMode, requireAdmin });
    } catch (err) {
      // file:// 환경에서는 fetch가 차단될 수 있으므로 기본 시간표 CSV 스냅샷으로 폴백
      const dayMap = ['일', '월', '화', '수', '목', '금', '토'];
      const lines = ['강의실,요일,시작 시간,종료 시간,수업명'];
      DEFAULT_SCHEDULES.forEach(cs => {
        const room = Room.getById(cs.room_id);
        lines.push([
          this.csvEscape(room ? room.room_name : cs.room_id),
          this.csvEscape(dayMap[cs.day_of_week]),
          this.csvEscape(cs.start_time),
          this.csvEscape(cs.end_time),
          this.csvEscape(cs.course_name)
        ].join(','));
      });
      const result = this.importCSV(lines.join('\n'), { duplicateMode, requireAdmin });
      if (result.success) result.usedFallbackSeed = true;
      return result;
    }
  }
};

// ─── 예약 로직 ──────────────────────────────────────────────
const Reservation = {
  // 특정 방의 특정 날짜 예약 현황 조회 (로컬 날짜 기준)
  getReservationsForRoom(room_id, date) {
    const targetDateStr = getLocalDateString(date);
    return DB.reservations.filter(r =>
      r.room_id === room_id &&
      getLocalDateString(r.start_time) === targetDateStr &&
      !['canceled'].includes(r.status)
    );
  },

  // 수업 시간표 조회
  getClassSchedules(room_id, date) {
    const d = (date instanceof Date) ? date : new Date(date);
    const dow = d.getDay(); // 0=일, 1=월 ... 6=토
    return DB.class_schedules.filter(s => s.room_id === room_id && s.day_of_week === dow);
  },

  // 슬롯 상태 계산 (30분 단위)
  getSlotStatus(room_id, datetime) {
    const dt = (datetime instanceof Date) ? datetime : new Date(datetime);
    const slotStart = dt.getTime();
    const slotEnd = slotStart + 30 * 60000;
    const timeStr = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    const dtEnd = new Date(slotEnd);
    const timeEndStr = `${String(dtEnd.getHours()).padStart(2, '0')}:${String(dtEnd.getMinutes()).padStart(2, '0')}`;

    // 1. 수업 시간 확인
    const classSchedules = this.getClassSchedules(room_id, dt);
    for (const cs of classSchedules) {
      if (timeStr < cs.end_time && timeEndStr > cs.start_time) {
        return 'class';
      }
    }

    // 2. 예약 확인 (시간 밀리초 겹침 판정)
    for (const rv of DB.reservations) {
      if (rv.room_id !== room_id || ['canceled', 'completed'].includes(rv.status)) continue;
      const rvStart = new Date(rv.start_time).getTime();
      const rvEnd = new Date(rv.end_time).getTime();
      if (slotStart < rvEnd && slotEnd > rvStart) {
        return 'rented';
      }
    }

    return 'available';
  },

  // 현재 사용자의 활성 예약 조회 (진행 중이거나 종료되지 않은 미래 예약)
  getActiveReservation(user_id) {
    const now = Date.now();
    return DB.reservations.find(r =>
      r.user_id === user_id &&
      ['reserved', 'in_use', 'pending'].includes(r.status) &&
      new Date(r.end_time).getTime() > now
    );
  },

  // 예약 생성
  create({ user_id, room_id, start_time, end_time, used_equipments, purpose, instrument_use }) {
    // 보안: 동시 여러 강의실 대여 불가
    const existing = this.getActiveReservation(user_id);
    if (existing) {
      return {
        success: false,
        error: '이미 대여(예약) 중인 강의실이 있습니다.\n동시에 여러 강의실을 대여할 수 없으며, 기존 예약을 취소하거나 이용 종료 후 다시 시도하세요.'
      };
    }

    const startDt = new Date(start_time);
    const endDt = new Date(end_time);

    // 시간 슬롯 가용성 확인
    let checkDt = new Date(startDt);
    while (checkDt < endDt) {
      const status = this.getSlotStatus(room_id, checkDt);
      if (status !== 'available') {
        return { success: false, error: '이 시간대는 사용할 수 없습니다.' };
      }
      checkDt = new Date(checkDt.getTime() + 30 * 60000);
    }

    // 오후 6시 이후 승인 필요 방은 반려
    const hour = startDt.getHours();
    const room = DB.rooms.find(r => r.room_id === room_id);
    if (room && room.requires_approval && hour >= 18) {
      return { success: false, error: '오후 6시 이후 신청은 반려됩니다.\n(승인 필요 강의실)' };
    }

    const reservation = {
      reservation_id: 'rv' + Date.now(),
      user_id,
      room_id,
      start_time: toLocalISOString(startDt),
      end_time: toLocalISOString(endDt),
      used_equipments: used_equipments || [],
      status: (room && room.requires_approval) ? 'pending' : 'reserved',
      purpose: purpose || '',
      instrument_use: instrument_use || false,
      created_at: toLocalISOString(new Date())
    };

    // 최신 예약이 가장 먼저 오도록 unshift
    DB.reservations.unshift(reservation);
    saveReservationsToStorage(DB.reservations);

    return { success: true, reservation };
  },

  // 예약 취소
  cancel(reservation_id, user_id) {
    const rv = DB.reservations.find(r => r.reservation_id === reservation_id);
    if (!rv) return { success: false, error: '예약을 찾을 수 없습니다.' };
    if (rv.user_id !== user_id && Session.currentUser?.role !== 'admin') {
      return { success: false, error: '본인의 예약만 취소할 수 있습니다.' };
    }
    rv.status = 'canceled';
    saveReservationsToStorage(DB.reservations);
    return { success: true };
  },

  // 예약 승인 (관리자)
  approve(reservation_id) {
    const rv = DB.reservations.find(r => r.reservation_id === reservation_id);
    if (!rv) return { success: false, error: '예약을 찾을 수 없습니다.' };
    rv.status = 'reserved';
    saveReservationsToStorage(DB.reservations);
    return { success: true };
  },

  // 예약 반려 (관리자)
  reject(reservation_id) {
    const rv = DB.reservations.find(r => r.reservation_id === reservation_id);
    if (!rv) return { success: false, error: '예약을 찾을 수 없습니다.' };
    rv.status = 'canceled';
    saveReservationsToStorage(DB.reservations);
    return { success: true };
  }
};

// ─── 강의실 로직 ─────────────────────────────────────────────
const Room = {
  getAll() { return DB.rooms; },
  getGroups() { return DB.room_groups || []; },
  getByGroup(group_id) {
    return DB.rooms
      .filter(r => r.parent_group_id === group_id)
      .sort((a, b) => (a.room_number || 0) - (b.room_number || 0));
  },
  getStandaloneRooms() {
    return DB.rooms.filter(r => !r.parent_group_id);
  },
  getGroupStats(group_id) {
    const children = this.getByGroup(group_id);
    const stats = { total: children.length, available: 0, rented: 0, classCount: 0, unavailable: 0 };
    children.forEach(r => {
      const st = this.getCurrentStatus(r.room_id);
      if (st === 'available') stats.available++;
      else if (st === 'rented') stats.rented++;
      else if (st === 'class') stats.classCount++;
      else stats.unavailable++;
    });
    return stats;
  },
  getById(id) { return DB.rooms.find(r => r.room_id === id); },
  getEquipment(room_id) { return DB.equipment.filter(e => e.room_id === room_id); },

  // 현재 진행 중이거나 곧 시작할 예약 조회 (미니 연습실 실시간 상태 표기용)
  getCurrentReservation(room_id) {
    const nowTime = Date.now();
    return DB.reservations.find(rv => {
      if (rv.room_id !== room_id || ['canceled', 'completed'].includes(rv.status)) return false;
      const s = new Date(rv.start_time).getTime();
      const e = new Date(rv.end_time).getTime();
      return nowTime >= s && nowTime < e && ['reserved', 'in_use'].includes(rv.status);
    }) || null;
  },

  // 강의실 현재 상태 계산 (대여 가능 / 다른 사람이 대여 중 / 수업시간 / 사용 불가)
  getCurrentStatus(room_id) {
    const room = this.getById(room_id);
    if (!room || !room.is_active) return 'unavailable';

    const now = new Date();
    const nowTime = now.getTime();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    // 1. 현재 진행 중인 수업 확인
    const classSchedules = Reservation.getClassSchedules(room_id, now);
    for (const cs of classSchedules) {
      if (timeStr >= cs.start_time && timeStr < cs.end_time) {
        return 'class';
      }
    }

    // 2. 현재 진행 중인 대여 확인
    for (const rv of DB.reservations) {
      if (rv.room_id !== room_id || ['canceled', 'completed'].includes(rv.status)) continue;
      const s = new Date(rv.start_time).getTime();
      const e = new Date(rv.end_time).getTime();
      if (nowTime >= s && nowTime < e && ['reserved', 'in_use'].includes(rv.status)) {
        return 'rented';
      }
    }

    return 'available';
  },

  getStatusLabel(status) {
    const map = {
      available: '대여 가능',
      rented: '사용 중',
      class: '수업 시간',
      unavailable: '점검 중'
    };
    return map[status] || status;
  },

  getRoomStatus(room_id) {
    return this.getCurrentStatus(room_id);
  }
};

// ─── 선형 아이콘 시스템 (strokeWidth 1.6) ────────────────────────
function makeSvg(paths, size = 18) {
  return `<span class="icon" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths}</svg></span>`;
}

const Icons = {
  building: (s = 18) => makeSvg('<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/><path d="M9 10h.01"/><path d="M15 10h.01"/>', s),
  home: (s = 18) => makeSvg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/>', s),
  door: (s = 18) => makeSvg('<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h20"/><path d="M13 20V4a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16"/><circle cx="10" cy="12" r="0.8"/>', s),
  folder: (s = 18) => makeSvg('<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z"/>', s),
  clipboard: (s = 18) => makeSvg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2"/><path d="M9 10h6"/><path d="M9 14h6"/><path d="M9 18h4"/>', s),
  user: (s = 18) => makeSvg('<circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6"/>', s),
  users: (s = 18) => makeSvg('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', s),
  shield: (s = 18) => makeSvg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', s),
  sliders: (s = 18) => makeSvg('<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>', s),
  logout: (s = 16) => makeSvg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>', s),
  search: (s = 18) => makeSvg('<circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16" y2="16"/>', s),
  calendar: (s = 16) => makeSvg('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', s),
  clock: (s = 16) => makeSvg('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>', s),
  key: (s = 15) => makeSvg('<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>', s),
  music: (s = 18) => makeSvg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>', s),
  piano: (s = 18) => makeSvg('<rect x="3" y="5" width="18" height="14" rx="2"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="8" y1="5" x2="8" y2="12"/><line x1="12" y1="5" x2="12" y2="12"/><line x1="16" y1="5" x2="16" y2="12"/>', s),
  stage: (s = 18) => makeSvg('<path d="M4 20h16"/><path d="M6 20V8l6-4 6 4v12"/><path d="M9 14c0-1.7 1.3-3 3-3s3 1.3 3 3v6H9v-6z"/>', s),
  tool: (s = 16) => makeSvg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', s),
  info: (s = 16) => makeSvg('<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>', s),
  alert: (s = 16) => makeSvg('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>', s),
  check: (s = 16) => makeSvg('<polyline points="20 6 9 17 4 12"/>', s),
  x: (s = 16) => makeSvg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', s),
  chevronLeft: (s = 18) => makeSvg('<polyline points="15 18 9 12 15 6"/>', s),
  chevronRight: (s = 18) => makeSvg('<polyline points="9 18 15 12 9 6"/>', s),
  chevronDown: (s = 18) => makeSvg('<polyline points="6 9 12 15 18 9"/>', s),
  upload: (s = 16) => makeSvg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>', s),
  eye: (s = 18) => makeSvg('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>', s),
  eyeOff: (s = 18) => makeSvg('<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>', s),
  plus: (s = 16) => makeSvg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', s),
};

function getRoomIconSvg(room, size = 20) {
  if (!room) return Icons.door(size);
  const name = room.room_name || '';
  if (name.includes('콘서트')) return Icons.stage(size);
  if (name.includes('피아노') || name.includes('연습실')) return Icons.piano(size);
  if (name.includes('합주') || name.includes('국악')) return Icons.music(size);
  return Icons.door(size);
}

// ─── 유틸리티 ───────────────────────────────────────────────
function showToast(message, type = 'info', duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateY(-20px)'; setTimeout(() => toast.remove(), 300); }, duration);
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일`;
}

function formatTime(dateStr) {
  const d = new Date(dateStr);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function formatDatetime(dateStr) {
  return `${formatDate(dateStr)} ${formatTime(dateStr)}`;
}

function maskName(name, fallbackId = '') {
  if (!name || !name.trim()) {
    return fallbackId ? `학생(${fallbackId})` : '학생';
  }
  const n = name.trim();
  if (n.length === 1) return n;
  if (n.length === 2) return n[0] + '*';
  return n[0] + '*'.repeat(n.length - 2) + n[n.length - 1];
}

function getDayName(dow) {
  return ['일','월','화','수','목','금','토'][dow];
}

// 현재 활성 nav 표시
function setActiveNav(pageId) {
  document.querySelectorAll('.bottom-nav a, .sidebar-nav a, .sidebar-nav button').forEach(el => {
    el.classList.toggle('active', el.dataset.page === pageId);
  });
}

// 페이지 초기화 공통
function initPage(pageId) {
  if (!Auth.requireLogin()) return false;
  setActiveNav(pageId);

  // 사용자 이름 표시
  const user = Session.currentUser;
  document.querySelectorAll('.user-name-display').forEach(el => {
    el.textContent = maskName(user.name, user.student_id);
  });
  document.querySelectorAll('.user-id-display').forEach(el => {
    el.textContent = user.student_id;
  });
  document.querySelectorAll('.user-role-display').forEach(el => {
    el.textContent = user.role === 'admin' ? '관리자' : '학생';
  });

  // 로그아웃 버튼
  document.querySelectorAll('.logout-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (confirm('로그아웃 하시겠습니까?')) Session.logout();
    });
  });

  // 관리자 메뉴 표시 여부
  if (Session.isAdmin()) {
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = '');
  } else {
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
  }

  return true;
}

// 공통 HTML 조각 삽입
function insertCommonHTML() {
  // Toast 컨테이너
  if (!document.getElementById('toast-container')) {
    const tc = document.createElement('div');
    tc.id = 'toast-container';
    document.body.appendChild(tc);
  }
}

document.addEventListener('DOMContentLoaded', insertCommonHTML);

