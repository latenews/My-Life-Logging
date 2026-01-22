// 페이지가 열리자마자 실행되는 함수
window.onload = function() {
    loadCategories(); // 드롭다운 항목 불러오기
    renderLogs();     // 저장된 일과 목록 불러오기
};

// 1. 서버에서 카테고리 목록 가져와서 드롭다운에 채우기
async function loadCategories() {
    try {
        const response = await fetch('/api/categories');
        const categories = await response.json();
        const select = document.getElementById('select-what');
        
        // 가져온 데이터를 드롭다운 옵션(<option>)으로 변환
        // 빈 값을 방지하기 위해 map을 사용합니다.
        select.innerHTML = categories.map(c => 
            `<option value="${c.name}">${c.name}</option>`
        ).join('');
    } catch (err) {
        console.error('카테고리를 불러오는데 실패했습니다:', err);
    }
}

// 2. 직접 입력 vs 드롭다운 선택 모드 전환
function toggleInputMode() {
    const select = document.getElementById('select-what');
    const input = document.getElementById('input-what');
    const btn = document.getElementById('toggle-btn');

    // 입력창이 숨겨져 있으면 보여주고, 선택창을 숨김
    if (input.style.display === 'none' || input.style.display === '') {
        input.style.display = 'block';
        select.style.display = 'none';
        btn.innerText = '선택';
        input.focus(); // 입력창에 바로 타이핑할 수 있게 포커스
    } else {
        input.style.display = 'none';
        select.style.display = 'block';
        btn.innerText = '직접';
    }
}

// 3. 현재 시간을 입력창에 자동으로 넣어주는 함수
function setCurrentTime(inputId) {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    document.getElementById(inputId).value = `${hours}:${minutes}`;
}

// 4. 새로운 일과를 데이터베이스에 저장하기
async function addLog() {
    const inputWhen = document.getElementById('input-when').value;
    const inputTill = document.getElementById('input-till').value;
    
    const selectElement = document.getElementById('select-what');
    const inputElement = document.getElementById('input-what');
    
    // 직접 입력 모드라면 입력창의 값을, 아니라면 드롭다운의 값을 가져옴
    const isDirectMode = inputElement.style.display === 'block';
    const finalWhat = isDirectMode ? inputElement.value.trim() : selectElement.value;

    if (!inputWhen || !finalWhat || !inputTill) {
        alert('모든 항목을 채워주세요!');
        return;
    }

    // 서버로 데이터 전송
    const response = await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            when: inputWhen, 
            what: finalWhat, 
            till: inputTill 
        })
    });

    if (response.ok) {
        // 입력창 비우기
        inputElement.value = '';
        
        // 직접 입력 모드였다면 다시 선택 모드로 전환 (선생님이 편하신 대로 조절 가능)
        if (isDirectMode) {
            toggleInputMode();
        }

        // 목록과 카테고리 드롭다운을 모두 새로고침
        renderLogs();
        loadCategories(); 
    } else {
        alert('저장에 실패했습니다.');
    }
}

// 5. 서버에서 목록을 가져와서 화면에 그리기
async function renderLogs() {
    try {
        const response = await fetch('/api/logs');
        const logs = await response.json();
        const listElement = document.getElementById('do-list');
        
        listElement.innerHTML = ''; // 기존 목록 비우기

        logs.forEach(log => {
            const li = document.createElement('li');
            li.innerHTML = `
                <div class="log-info">
                    <strong>${log.when} ~ ${log.till}</strong>: ${log.what}
                </div>
                <button class="delete-btn" onclick="deleteLog(${log.id})">삭제</button>
            `;
            listElement.appendChild(li);
        });
    } catch (err) {
        console.error('목록을 불러오는 중 에러 발생:', err);
    }
}

// 6. 일과 삭제하기
async function deleteLog(id) {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    
    await fetch(`/api/logs/${id}`, { method: 'DELETE' });
    renderLogs();
}

// 7. 엑셀로 내보내기
function exportToExcel() {
    window.location.href = '/api/export';
}