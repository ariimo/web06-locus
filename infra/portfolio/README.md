# 포트폴리오 배포 (서버 1대)

웹, API, Postgres(PostGIS), Elasticsearch, RabbitMQ, Redis를 서버 한 대에서 Docker Compose로 실행해요.
외부에는 Caddy(80, 443)만 열고, Caddy가 HTTPS 인증서를 자동으로 발급·갱신해요.

```text
브라우저 ─HTTPS─▶ Caddy ─▶ nginx(웹) ─/api─▶ API ─▶ Postgres / Redis / RabbitMQ / Elasticsearch
```

## 데모에서 동작하지 않는 기능

| 기능                     | 이유                                                        |
| ------------------------ | ----------------------------------------------------------- |
| 사진 업로드              | NCP Object Storage와 Cloud Functions(썸네일)를 쓰지 않아요  |
| 소셜 로그인, 이메일 가입 | 앱 설정과 메일 발송을 쓰지 않아요. 데모 계정으로 로그인해요 |
| 푸시 알림                | Firebase 설정이 없으면 꺼져요                               |
| 오리 AI 문구             | CLOVA Studio 설정이 없으면 기본 문구를 보여줘요             |

## 1. 준비 (콘솔에서)

1. **서버**: Ubuntu, 메모리 8GB 권장, 공인 IP
2. **방화벽(ACG)**: 22(내 IP만), 80, 443
3. **도메인**: A 레코드를 서버 공인 IP로 연결
4. **NCP Maps**: Application을 만들고 Dynamic Map, Geocoding, Reverse Geocoding을 선택해요.
   서비스 URL에 `https://<도메인>`을 등록하고 Client ID와 Client Secret을 받아요.

## 2. 서버 설치

```bash
# Docker 설치
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # 다시 로그인해야 적용돼요

git clone https://github.com/ariimo/web06-locus.git
cd web06-locus/infra/portfolio
cp .env.example .env
```

`.env`에서 **꼭 채워야 하는 값**을 넣어요. 비밀번호는 영문과 숫자만 써요.

```bash
openssl rand -hex 32   # JWT 비밀값 만들기 (두 번 실행해 각각 넣기)
```

## 3. 실행

```bash
# 이미지 빌드 (처음엔 몇 분 걸려요)
docker compose build

# 테이블 만들기 (DB가 함께 뜨고, 처음 한 번 PostGIS도 설치돼요)
docker compose run --rm locus-api pnpm --filter @locus/api exec prisma db push

# 전체 실행
docker compose up -d

# 데모 계정과 기록 만들기 (이미 있으면 건너뛰어요)
docker compose exec locus-api pnpm --filter @locus/api db:seed:portfolio
```

`https://<도메인>`에 접속하면 로그인 화면에 **데모 계정으로 둘러보기** 버튼이 보여요.
로그인하면 처음 한 번 둘러보기 안내가 뜨고, 이후에는 오른쪽 아래 **데모 안내** 버튼으로 다시 열 수 있어요.
인증서는 처음 접속할 때 발급되므로, 도메인 연결과 80·443 포트가 열려 있어야 해요.

## 데모 데이터 초기화

모두가 같은 데모 계정을 쓰므로 기록이 바뀔 수 있어요. 데모 기록을 지우고 처음 상태로 다시 만들어요.
기록 날짜는 실행한 날을 기준으로 다시 정해져요.

```bash
docker compose exec -e DEMO_RESET=1 locus-api pnpm --filter @locus/api db:seed:portfolio
```

매일 새벽 4시에 자동으로 초기화하려면 `crontab -e`에 추가해요. (경로는 서버에 맞게)

```bash
0 4 * * * cd /root/web06-locus/infra/portfolio && docker compose exec -T -e DEMO_RESET=1 locus-api pnpm --filter @locus/api db:seed:portfolio >> /var/log/locus-demo-reset.log 2>&1
```

## 4. 코드 업데이트

```bash
git pull
docker compose up -d --build
# 스키마가 바뀌었다면
docker compose exec locus-api pnpm --filter @locus/api exec prisma db push
```

## 문제 확인

```bash
docker compose ps
docker compose logs -f locus-api
docker compose logs caddy        # 인증서 발급 실패 시
```

- **지도가 안 보여요**: NCP Maps의 서비스 URL에 지금 도메인이 등록돼 있는지 확인해요.
- **검색 결과가 없어요**: 데모 데이터를 넣은 뒤 몇 초 기다려요. 이벤트가 RabbitMQ를 거쳐 Elasticsearch에 저장돼요.
- **Elasticsearch가 자꾸 꺼져요**: 메모리가 부족한 것일 수 있어요. `.env`의 `ES_HEAP`을 줄이거나 서버 메모리를 늘려요.
