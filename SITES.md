# 휴온스 입문교육 사이트 목록

모두 정적 HTML이며 Vercel 팀 `suyeon15`의 프로젝트입니다.

| 사이트 | 저장소 폴더 | Vercel 프로젝트 | 주소 | 관리자 주소 | 데이터 저장소 |
|---|---|---|---|---|---|
| 사진관리 | `photo/` | `huons-photo` | https://huons-photo.vercel.app | https://huons-photo.vercel.app/admin | Supabase `rbvhohhuqaryzuahskfe`: 테이블 `hp_photos`, 스토리지 버킷 `hp-photos`, RPC `hp_public_list`·`hp_public_stats`·`hp_delete_own`·`hp_admin_login`·`hp_admin_search`·`hp_admin_stats`·`hp_admin_delete`·`hp_admin_delete_all`. 브라우저 localStorage `hp_mine` |
| 명함 | `bizcard/` | `huons-bizcard` | https://huons-bizcard.vercel.app | https://huons-bizcard.vercel.app/admin.html | Supabase `rbvhohhuqaryzuahskfe`: 테이블 `bc_cards`, RPC `bc_search`·`bc_delete`. localStorage `bc_draft` |
| 뇌그림 | `brain/` | `huons-brain-week` | https://huons-brain-week.vercel.app | https://huons-brain-week.vercel.app/admin.html | Supabase `aptvbydrycmfygdgqckk`: 테이블 `brain_entries`. localStorage `brain_name`·`brain_cid` |
| 핵심가치 조별 추첨 | `core-value-draw/` | `huons-core-value-draw` | https://huons-core-value-draw.vercel.app | 없음 | 서버 저장 없음. 브라우저 localStorage `huons-core-value-draw-v2` |
| 통합 입문교육 페이지 | `hub/` | `huons-onboarding` | https://huons-onboarding.vercel.app | https://huons-onboarding.vercel.app/?admin | 없음. 위 사이트들을 iframe 탭으로 표시(`hub/index.html`의 `SITES` 목록). 사이트 주소가 바뀌면 여기도 고칠 것 |

Supabase 주소·anon(publishable) 키는 각 폴더의 `config.js`(명함은 `config.js`, 뇌그림은 `brain.js`)에 있습니다. 브라우저 공개용 키이며 권한은 DB의 RLS/함수가 막습니다.

## 배포 방법

Git 연동이 아니라 파일 업로드 방식입니다. Vercel MCP `create_deployment`에
`skipAutoDetectionConfirmation: "1"`, requestBody
`{ name, project: "<프로젝트명>", target: "production", files: [{ file, encoding: "utf-8", data }] }`
로 해당 폴더 안 파일 전체(README.md 제외 가능)를 올립니다. 배포 후 실제 주소에서 바뀐 내용이 나오는지 확인합니다.

배포본과 저장소 파일이 같은지는 Vercel `list_deployment_files`가 주는 파일 `uid`(파일 내용의 SHA1)와 `sha1sum` 결과를 비교하면 됩니다.
