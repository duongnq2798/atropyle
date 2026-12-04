import { defineMessages } from '@/i18n/core';

/**
 * The home page after the hero (spec §18.4.3 Task 7a, and the plain-home pass: the three numbers and the two endings),
 * read only by server components (src/home/bands.tsx through src/i18n/say.tsx): none of it reaches a script. `~` is a
 * space where a line must not break, as in home.messages.ts: "X Layer" is one name, and a Vietnamese word of two
 * syllables stays on one line. Every number is a parameter, the zeros of the three numbers too (NONE of bands.tsx).
 */
const glue = (s: string): string => s.replaceAll('~', '\u00A0');

export const messages = defineMessages(
  {
    numsTitle: 'Atropyle in three numbers',
    numPaid: glue('{min}~min {sec}~s'),
    numPaidSay: glue(
      'A rehearsal on X~Layer mainnet: from a new vault to a real heir paid, and nobody pressed a button.',
    ),
    numPaidDoor: 'Watch it happen',
    numCases: glue('{none} of~{cases}'),
    numCasesSay: 'Of every situation a vault can ever meet, not one lets money leave early.',
    numCasesDoor: 'Check them all yourself',
    numKeys: glue('{none}~keys'),
    numKeysSay:
      'Your tokens stay in your wallet until the day they go to your heirs. Atropyle never holds them, or your keys.',
    numKeysDoor: glue('Live on X~Layer mainnet since~{date}'),
    filmTitle: 'See it happen, in under three minutes.',
    filmSay: glue(
      'The problem, the vault, the proof, and a real heir paid on X~Layer mainnet. English voice, with captions.',
    ),
    filmWatch: 'Watch the film on YouTube',
    quiet1: glue('X~Layer cannot tell when you are gone. So Atropyle asks, now and then.'),
    compareTitle: 'The same wallet, two endings.',
    compareNo: 'Without a plan',
    compareYes: 'With Atropyle',
    compareNo1: 'The secret words that open your wallet sit in a drawer, or only in your head.',
    compareNo2: 'Your family may not even know the wallet exists.',
    compareNo3: 'Nobody can sign for you, so the coins are lost for good.',
    compareYes1: 'You keep your wallet and your keys. Nobody holds anything for you.',
    compareYes2: 'If you go quiet, your family receives exactly what you chose.',
    compareYes3: 'The rules are public and proven, and no one, not even us, can change them.',
    quiet2: 'Rules like this are usually a promise. Here they are a circuit, and you can check every case.',
    trustCases: 'cases',
    trustLine: glue(
      'Every turn of the story above was decided by the same rules: a tiny logic circuit, stored on X~Layer where no one can change it. It decides when assets may leave; the contracts decide who receives how much. The proof covers the rules, not everything.',
    ),
    trustEngineers: 'For engineers',
    trustCircuit: glue(
      'The policy circuit: {nand} NAND gates and {latch} latches in {depth} layers, stored in the TapeOut processor on X~Layer. The keccak of its netlist, frozen on chain:',
    ),
    trustEdges: 'Read its edges',
    trustRun: 'Run the proof yourself',
    trustStatus: glue('Live vaults on X~Layer, counted from the chain'),
    agentStamp: glue('Before day~{day} · Planned in words'),
    agentTitle: 'Plan in plain words. Sign in your own wallet.',
    agentLead: 'Ask your AI agent. It checks the plan and prepares the vault.',
    agentYou: 'You',
    agentAgent: 'Agent',
    agentTool: 'Tool call',
    agentLine1: 'If I can no longer sign, my USDC should go to my two children, {a}% and {b}%. My sister can confirm.',
    agentLine2: 'The plan checks out: two heirs, your sister as guardian, a check-in every {period}.',
    agentLine3: glue(
      'If you go quiet, the alarm sounds on day~{alarm}. Once your sister confirms, your children can claim from day~{gate}.',
    ),
    agentLine4: 'Ready. Nothing is sent until you sign.',
    agentCaption: 'An illustrated session. The tool names are real.',
    agentInstall: glue('Add Atropyle to Claude~Code'),
    agentMore: 'Other agents, the CLI and the SDK',
    closeTitle: 'Rehearse it before it is real.',
    closeLead: glue(
      'A Drill is a rehearsal: a real vault on X~Layer whose clock runs in minutes instead of months. Watch the gate open before you trust it with more.',
    ),
  },
  {
    numsTitle: glue('Atropyle qua ba con~số'),
    numPaid: glue('{min}~phút {sec}~giây'),
    numPaidSay: glue(
      'Một buổi diễn~tập trên mainnet X~Layer: từ lúc lập vault tới khi một người~thừa~kế thật nhận~tiền, không ai bấm nút nào.',
    ),
    numPaidDoor: glue('Xem~lại từng bước'),
    numCases: glue('{none} trên~{cases}'),
    numCasesSay: glue('Trong mọi tình~huống một vault có~thể gặp, không tình~huống nào để tiền rời đi sớm.'),
    numCasesDoor: glue('Tự kiểm tất~cả'),
    numKeys: glue('{none}~khoá'),
    numKeysSay: glue(
      'Token của bạn nằm~yên trong ví cho~tới ngày được trao cho người~thừa~kế. Atropyle không bao~giờ giữ token, hay khoá của bạn.',
    ),
    numKeysDoor: glue('Đang chạy trên mainnet X~Layer từ~{date}'),
    filmTitle: glue('Xem tận~mắt, chưa tới ba~phút.'),
    filmSay: glue(
      'Vấn~đề, chiếc vault, phần chứng~minh, và một người~thừa~kế thật nhận~tiền trên mainnet X~Layer. Giọng đọc tiếng~Anh, có phụ~đề.',
    ),
    filmWatch: glue('Xem phim trên YouTube'),
    quiet1: glue('X~Layer không tự biết khi nào bạn không~còn ở~đây. Vì~vậy, thỉnh~thoảng Atropyle hỏi bạn.'),
    compareTitle: glue('Cùng một ví, hai cái~kết.'),
    compareNo: glue('Không có kế~hoạch'),
    compareYes: 'Có Atropyle',
    compareNo1: glue('Những từ bí~mật mở ví của bạn nằm trong ngăn~kéo, hoặc chỉ ở trong đầu bạn.'),
    compareNo2: glue('Gia~đình bạn có~thể không hề biết chiếc ví đó tồn~tại.'),
    compareNo3: glue('Không ai ký thay được bạn, nên số tiền đó mất vĩnh~viễn.'),
    compareYes1: glue('Bạn vẫn giữ ví và khoá của mình. Không ai giữ hộ bạn thứ gì.'),
    compareYes2: glue('Nếu bạn im~lặng, gia~đình nhận đúng phần bạn đã chọn.'),
    compareYes3: glue('Luật được công~khai và đã chứng~minh, và không ai, kể~cả chúng~tôi, sửa được.'),
    quiet2: glue(
      'Luật như thế này thường chỉ là một lời~hứa. Ở~đây chúng là một circuit, và bạn kiểm được mọi trường~hợp.',
    ),
    trustCases: glue('trường~hợp'),
    trustLine: glue(
      'Mỗi bước của câu~chuyện ở trên đều do cùng một bộ luật quyết~định: một mạch logic nhỏ, lưu trên X~Layer, không ai sửa được. Mạch quyết~định khi nào tài~sản được rời ví; các hợp~đồng quyết~định ai nhận bao~nhiêu. Chứng~minh này phủ các luật, không phủ mọi~thứ.',
    ),
    trustEngineers: glue('Dành cho kỹ~sư'),
    trustCircuit: glue(
      'Circuit chính~sách: {nand} cổng NAND và {latch} latch trong {depth} lớp, lưu trong processor TapeOut trên X~Layer. Keccak của netlist, đóng~băng trên chain:',
    ),
    trustEdges: glue('Đọc giới~hạn của nó'),
    trustRun: glue('Tự chạy chứng~minh'),
    trustStatus: glue('Các vault đang chạy trên X~Layer, đếm từ chain'),
    agentStamp: glue('Trước ngày~{day} · Lập kế~hoạch bằng lời'),
    agentTitle: glue('Lập kế~hoạch bằng lời thường. Ký bằng ví của chính bạn.'),
    agentLead: glue('Hỏi agent AI của bạn. Nó kiểm kế~hoạch và chuẩn~bị vault.'),
    agentYou: 'Bạn',
    agentAgent: 'Agent',
    agentTool: glue('Gọi công~cụ'),
    agentLine1: glue('Nếu tôi không~còn ký được, USDC của tôi nên về hai con, {a}% và {b}%. Chị tôi có~thể xác~nhận.'),
    agentLine2: glue('Kế~hoạch hợp~lệ: hai người thừa~kế, chị bạn là giám~hộ, điểm~danh mỗi {period}.'),
    agentLine3: glue(
      'Nếu bạn im~lặng, báo~động bật vào ngày~{alarm}. Khi chị bạn xác~nhận, các con bạn có~thể nhận từ ngày~{gate}.',
    ),
    agentLine4: glue('Xong. Chưa có gì được gửi cho~tới khi bạn ký.'),
    agentCaption: glue('Một phiên minh~hoạ. Tên công~cụ là thật.'),
    agentInstall: glue('Thêm Atropyle vào Claude~Code'),
    agentMore: glue('Agent khác, CLI và SDK'),
    closeTitle: glue('Diễn~tập trước khi là thật.'),
    closeLead: glue(
      'Drill là một buổi diễn~tập: một vault thật trên X~Layer, với đồng~hồ chạy theo phút thay vì theo tháng. Hãy xem cổng mở trước khi giao thêm tài~sản.',
    ),
  },
);
