import { defineMessages, phrases } from '@/i18n/core';

/**
 * `~` is a space where a line must not break; glue() turns it into U+00A0, as in proof.messages.ts. Vietnamese writes
 * the syllables of one word with spaces between them, so a phone can split "xảy ra" or "điểm danh" across two lines,
 * and "X Layer" is one name in both languages: a line that ends on a lone "X" reads as a typo. The hero's Vietnamese
 * is glued word by word, measured at 320 to 1440 px (7C-T4); home-messages.test.ts holds every "X Layer" here.
 * The lead names the vault and the check-in in plain words on first mention (the shared terms of the plain-home pass).
 * The custody and mainnet facts moved under the hero, into the three numbers (story.messages.ts, server text only).
 */
const glue = (s: string): string => s.replaceAll('~', '\u00A0');

export const messages = defineMessages(
  {
    title: 'Atropyle',
    heroTitle: 'What happens to your crypto when you can no longer sign?',
    // Three lines at most on a 1440 × 800 laptop, so the Drill offer stays in the first screen (e2e home.spec.ts).
    heroLead: glue(
      'Nothing, unless you plan for it. Make a vault: your inheritance plan, kept on X~Layer. Check in now and then. If you go quiet, the people you chose receive what you left them.',
    ),
    heroDrill: 'Rehearse it in about 6 minutes',
    // {fee}: DRILL_OWNER_FEE_WEI of src/config/facts.ts, in OKB (src/home/fee.ts): never typed here.
    heroDrillNote: glue(
      'No Atropyle fee: you pay only the X~Layer network fee, in OKB. Our own rehearsal on mainnet cost about {fee}~OKB in all.',
    ),
    heroProof: 'See the proof',
    heroHeirDoor: 'Named as an heir or a guardian? Start here',
    // {gates}: CIRCUIT.nands of src/home/hero-circuit.ts, never typed here. The head of the circuit panel (hero.tsx).
    panelHead: glue('The real rules · {gates} logic gates · on X~Layer'),
    askLegend: 'Ask the circuit',
    askAlive: 'If I keep checking in',
    askSilent: 'If I go silent',
    askLiar: 'If my guardians lie while I keep checking in',
    answerAlive: 'The gate stays closed. Your wallet stays yours.',
    answerSilent: 'The gate opens. Your heirs can claim.',
    answerLiar: 'The gate stays closed. Your check-in outweighs their word.',
    askCaption: glue(
      'The answer comes from the real rules: a tiny logic circuit, stored on X~Layer where no one can change it.',
    ),
    askRunAll: 'Run all {cases} cases yourself',
    askButton: glue('Ask X~Layer'),
    askBusy: glue('Asking X~Layer…'),
    askHint: glue('Your browser asks the processor on X~Layer the same question. No signature needed.'),
    askUnreachable: glue('X~Layer is not reachable from this device.'),
  },
  {
    title: 'Atropyle',
    heroTitle: glue('Chuyện gì xảy~ra với tài~sản crypto của bạn khi bạn không~còn ký được~nữa?'),
    heroLead: glue(
      'Không có gì cả, trừ khi bạn chuẩn~bị trước. Hãy lập một vault: kế~hoạch thừa~kế của bạn, lưu trên X~Layer. Thỉnh~thoảng bạn điểm~danh. Nếu bạn im~lặng, những người bạn đã chọn sẽ nhận phần bạn để~lại.',
    ),
    heroDrill: glue('Diễn~tập trong khoảng 6~phút'),
    heroDrillNote: glue(
      'Atropyle không thu~phí: bạn chỉ trả phí mạng X~Layer, bằng OKB. Buổi diễn~tập của chính chúng~tôi trên mainnet tốn tổng~cộng khoảng {fee}~OKB.',
    ),
    heroProof: glue('Xem chứng~minh'),
    heroHeirDoor: glue('Bạn là người~thừa~kế hay giám~hộ? Bắt~đầu ở~đây'),
    panelHead: glue('Luật thật · {gates} cổng logic · trên X~Layer'),
    askLegend: 'Hỏi circuit',
    askAlive: glue('Nếu tôi vẫn điểm~danh'),
    askSilent: glue('Nếu tôi im~lặng'),
    askLiar: glue('Nếu giám~hộ nói~dối khi tôi vẫn điểm~danh'),
    answerAlive: glue('Cổng vẫn đóng. Ví vẫn là của~bạn.'),
    answerSilent: glue('Cổng mở. Người thừa~kế của bạn có~thể nhận.'),
    answerLiar: glue('Cổng vẫn đóng. Lần điểm~danh của bạn nặng hơn lời họ.'),
    askCaption: glue('Câu trả~lời đến từ chính luật thật: một mạch logic nhỏ, lưu trên X~Layer, không ai sửa được.'),
    askRunAll: glue('Tự chạy cả {cases} trường~hợp'),
    askButton: glue('Hỏi X~Layer'),
    askBusy: glue('Đang hỏi X~Layer…'),
    askHint: glue('Trình~duyệt của bạn hỏi processor trên X~Layer đúng câu này. Bạn không cần ký gì.'),
    askUnreachable: glue('Không kết~nối được tới X~Layer từ thiết~bị này.'),
  },
  {
    title: 'Atropyle',
    heroTitle: phrases('当你|再也|无法|签名，你的|加密资产|会|怎样？'),
    heroLead:
      '什么都不会发生，除非你提前安排。建一个金库：你的继承计划，保存在 X Layer 上。时不时签到一下。如果你沉默了，你选定的人会收到你留给他们的东西。',
    heroDrill: '用大约 6 分钟演练一遍',
    heroDrillNote:
      'Atropyle 不收费：你只需用 OKB 支付 X Layer 网络手续费。我们自己在主网上的演练，总共只花了大约 {fee} OKB。',
    heroProof: '查看证明',
    heroHeirDoor: '被指定为继承人或守护人？从这里开始',
    panelHead: '真实规则 · {gates} 个逻辑门 · 在 X Layer 上',
    askLegend: '问问电路',
    askAlive: '如果我一直签到',
    askSilent: '如果我沉默了',
    askLiar: '如果我还在签到，守护人却撒了谎',
    answerAlive: '门保持关闭。你的钱包仍然属于你。',
    answerSilent: '门打开了。你的继承人可以领取。',
    answerLiar: '门保持关闭。你的签到比他们的话更有分量。',
    askCaption: '答案来自真实的规则：一个很小的逻辑电路，存放在 X Layer 上，谁也改不了。',
    askRunAll: '亲自运行全部 {cases} 种情况',
    askButton: '问 X Layer',
    askBusy: '正在询问 X Layer…',
    askHint: '你的浏览器会向 X Layer 上的处理器提出同一个问题，不需要签名。',
    askUnreachable: '这台设备连不上 X Layer。',
  },
);
