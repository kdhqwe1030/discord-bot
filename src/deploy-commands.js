import { REST, Routes } from "discord.js";
import "dotenv/config";

const commands = [
  {
    name: "poll-create",
    description: "새로운 투표를 생성합니다.",
    options: [
      {
        name: "question",
        description: "투표 제목 ex: 오늘 5인큐 할 사람!",
        type: 3,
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
