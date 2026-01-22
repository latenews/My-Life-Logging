const express = require('express');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const XLSX = require('xlsx');
const app = express();

app.use(express.json());
app.use(express.static('.'));

let db;

// 1. 데이터베이스 및 테이블 초기화
(async () => {
    db = await open({
        filename: './diary.db',
        driver: sqlite3.Database
    });

    // 일과 기록 테이블
    await db.exec(`
        CREATE TABLE IF NOT EXISTS logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            "when" TEXT,
            what TEXT,
            till TEXT
        )
    `);

    // 카테고리 테이블
    await db.exec(`
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE
        )
    `);

    // 초기 데이터 삽입
    const count = await db.get('SELECT COUNT(*) as cnt FROM categories');
    if (count.cnt === 0) {
        const initialCategories = ['업무', '식사', '휴식', '운동', '자기계발'];
        for (const cat of initialCategories) {
            await db.run("INSERT INTO categories (name) VALUES (?)", [cat]);
        }
    }

    console.log('✅ SQLite 데이터베이스 및 시간 계산 로직 준비 완료!');
    app.listen(3000, () => console.log('🚀 서버 시작: http://localhost:3000'));
})();

// 2. 카테고리 목록 가져오기 API
app.get('/api/categories', async (req, res) => {
    try {
        const list = await db.all('SELECT * FROM categories ORDER BY name ASC');
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: "카테고리 로드 실패" });
    }
});

// 3. 일과 저장하기 (자동 카테고리 추가 포함)
app.post('/api/logs', async (req, res) => {
    const { when, what, till } = req.body;
    try {
        await db.run('INSERT INTO logs ("when", what, till) VALUES (?, ?, ?)', [when, what, till]);
        await db.run('INSERT OR IGNORE INTO categories (name) VALUES (?)', [what.trim()]);
        res.json({ message: "성공" });
    } catch (err) {
        res.status(500).json({ error: "저장 실패" });
    }
});

// 4. 일과 목록 가져오기 API
app.get('/api/logs', async (req, res) => {
    try {
        const logs = await db.all('SELECT * FROM logs ORDER BY id DESC');
        res.json(logs);
    } catch (err) {
        res.status(500).json({ error: "로드 실패" });
    }
});

// 5. 일과 삭제하기 API
app.delete('/api/logs/:id', async (req, res) => {
    try {
        await db.run('DELETE FROM logs WHERE id = ?', req.params.id);
        res.json({ message: "삭제 완료" });
    } catch (err) {
        res.status(500).json({ error: "삭제 실패" });
    }
});

// 6. [업그레이드] 엑셀 내보내기 (순서 조정 및 시간 계산 로직)
app.get('/api/export', async (req, res) => {
    try {
        const logs = await db.all('SELECT "when", till, what FROM logs ORDER BY id DESC');
        
        const processedData = logs.map(log => {
            let durationStr = "-";
            
            if (log.when && log.till) {
                const [startH, startM] = log.when.split(':').map(Number);
                const [endH, endM] = log.till.split(':').map(Number);
                
                const startTotal = startH * 60 + startM;
                const endTotal = endH * 60 + endM;
                
                let diff = endTotal - startTotal;
                if (diff < 0) diff += 1440; // 자정이 넘어가면 24시간(1440분) 더함

                const h = Math.floor(diff / 60);
                const m = diff % 60;
                
                if (h > 0) {
                    durationStr = m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
                } else {
                    durationStr = `${m}분`;
                }
            }

            // 선생님이 요청하신 열 순서: 시작 -> 종료 -> 사용시간 -> 내용
            return {
                '시작 시간': log.when,
                '종료 시간': log.till,
                '사용 시간': durationStr,
                '내용': log.what
            };
        });

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.json_to_sheet(processedData);

        XLSX.utils.book_append_sheet(workbook, worksheet, '나의 일과 기록');
        const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=my_daily_report.xlsx');
        res.send(buffer);
    } catch (err) {
        console.error(err);
        res.status(500).send('엑셀 생성 실패');
    }
});