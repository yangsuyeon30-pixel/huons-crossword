# HUONS PHOTO — 사진 업로드 & 관리자 검색

- `index.html` : 사진 업로드 (이름·소속·메모)
- `admin.html` : 관리자 대시보드 (인포그래픽 통계, 이름 검색, 사진 확대/이동)
- 저장소: Supabase (`hp_photos` 테이블, `hp-photos` 버킷)
- 보안: 익명 사용자는 업로드만 가능, 목록 조회 불가. 관리자 검색은 비밀번호 확인 DB 함수로만 가능.
- Vercel 배포 시 Root Directory = `photo`
