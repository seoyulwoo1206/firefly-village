// "모두의 Claude" 중계 서버 주소. 키가 없는 사람도 이 서버를 거쳐 Claude와 이야기해요.
// 이 주소는 공개돼도 괜찮아요. 진짜 API 키는 서버(Cloudflare Worker, worker/ 폴더)의 비밀 값에만 있어요.
// 절대 여기에 API 키(sk-ant-...)를 적지 마세요. 비워 두면 전처럼 체험 모드예요.
export const sharedAI = { url: '' };
