import { REST, Routes } from "discord.js";
import "dotenv/config";

const commands = [
  // ========================
  // /poll-create
  // ========================
  {
    name: "poll-create",
    description: "새로운 투표를 생성합니다.",
    options: [
      {
        name: "question",
        description: "투표 제목 ex: 오늘 5인큐 할 사람!",
        type: 3, // STRING
        required: true,
      },
      {
        name: "options",
        description: "콤마(,)로 구분된 선택지 예: 참여, 미참여",
        type: 3,
        required: true,
      },
      {
        name: "duration",
        description: "투표 유지 시간 (예: 5m, 10m, 1h)",
        type: 3,
        required: false,
      },
    ],
  },

  // // ========================
  // // /poll-list
  // // ========================
  { name: "poll-list", description: "오늘 열린 투표 목록을 보여줍니다." },

  // // ========================
  // // /poll-result
  // // ========================
  {
    name: "poll-result",
    description: "특정 투표 결과를 확인합니다.",
    options: [
      {
        name: "id",
        description: "확인할 투표의 ID (poll-list에서 확인 가능)",
        type: 3,
        required: false,
      },
    ],
  },

  // ========================
  // /poll-delete
  // ========================
  {
    name: "poll-delete",
    description: "특정 투표를 삭제합니다.",
    options: [
      {
        name: "id",
        description: "삭제할 투표 메시지의 ID를 입력하세요.",
        type: 3,
        required: true,
      },
    ],
  },

  // ========================
  // /poll-edit
  // ========================
  {
    name: "poll-edit",
    description: "투표 종료 시간을 수정합니다.",
    options: [
      {
        name: "id",
        description: "수정할 투표의 ID (poll-list에서 확인 가능)",
        type: 3,
        required: true,
      },
      {
        name: "duration",
        description: "새로운 종료 시간 (예: 5m, 10m, 1h)",
        type: 3,
        required: true,
      },
    ],
  },
  // ========================
  // /poll-edit
  // ========================
  {
    name: "poll-help",
    description: "투표 봇 사용 가이드를 표시합니다.",
  },
];
const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

try {
  console.log("🔄 명령어 등록 중...");
  // await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), {
  //   body: [],
  // });
  await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), {
    body: commands,
  });
  console.log("✅ 명령어 등록 완료!");
} catch (error) {
  console.error(error);
}
