# HUONS BIZCARD — 입문교육 명함 만들기

- Vercel 프로젝트: `huons-bizcard` → https://huons-bizcard.vercel.app (관리자: `/admin.html`)
- `index.html` : 참가자 명함 작성·제출 (작성 중 내용은 브라우저 localStorage `bc_draft`에 임시 저장)
- `admin.html` : 관리자 화면 (명함 검색·확대·삭제·전체 삭제)
- `common.css`, `config.js` : 공통 스타일, Supabase 공개 설정과 명함 그리기 함수
- 저장소: Supabase (`bc_cards` 테이블, RPC `bc_search`·`bc_delete`)
- 배포: Git 연동 아님. 폴더 안 파일 전체를 Vercel에 업로드(SITES.md 참고)

이 폴더의 파일은 2026-12-18 기준 production 배포본(dpl_CVVbtM1ZcAr13KCbUSAJiFSbg5Mg)의 파일과 SHA1이 같은 원본입니다.
