import { defineMessages } from '@/i18n/core';

/**
 * The words of the heir letter, each with a short meaning (Plan 7B Task 11). The site's one source of truth for what
 * these words mean, for a reader with no crypto knowledge: the plain meaning first, one or two short sentences. The
 * vault holds only an approval, so no meaning says it holds or contains assets.
 */
export const messages = defineMessages(
  {
    title: 'Words in this letter',
    open: 'What "{term}" means',
    vault: 'Vault',
    vaultDef:
      "An inheritance plan, kept on X Layer. It holds nothing: the assets stay in the owner's wallet until the rules pass them on.",
    checkIn: 'Check-in',
    checkInDef: 'The owner saying “I’m still here”. Each check-in starts the clock again.',
    alarm: 'Alarm',
    alarmDef:
      'Raised when the owner is late to check in: one last window to answer before the plan passes to the heirs.',
    guardian: 'Guardian',
    guardianDef:
      "A person the owner trusts to confirm. Enough of them together can confirm the owner has died, or move the owner's assets to a new wallet if the owner loses it.",
    xlayer: 'X Layer',
    xlayerDef: 'The public network where the plan is kept. Anyone can look up what happens there.',
  },
  {
    title: 'Các từ trong lá thư này',
    open: '"{term}" nghĩa là gì',
    vault: 'Vault',
    vaultDef:
      'Một kế hoạch thừa kế, lưu trên X Layer. Nó không giữ gì: tài sản nằm trong ví của chủ vault cho tới khi luật trao chúng đi.',
    checkIn: 'Điểm danh',
    checkInDef: 'Chủ vault báo “Tôi vẫn ở đây”. Mỗi lần điểm danh, đồng hồ đếm lại từ đầu.',
    alarm: 'Báo động',
    alarmDef:
      'Bật lên khi chủ vault trễ hạn điểm danh: khoảng thời gian cuối để trả lời trước khi kế hoạch được trao cho người thừa kế.',
    guardian: 'Người giám hộ',
    guardianDef:
      'Người được chủ vault tin cậy để xác nhận. Đủ số người cùng đồng ý thì có thể xác nhận chủ vault đã qua đời, hoặc chuyển tài sản sang ví mới nếu chủ vault mất ví.',
    xlayer: 'X Layer',
    xlayerDef: 'Mạng công khai nơi kế hoạch được lưu. Ai cũng tra được những gì xảy ra trên đó.',
  },
  {
    title: '这封信里的词',
    open: '“{term}”是什么意思',
    vault: '金库',
    vaultDef:
      '一份继承计划，保存在 X Layer 上。它本身不存放任何东西：资产一直留在所有者的钱包里，直到规则把它们交出去。',
    checkIn: '签到',
    checkInDef: '所有者告诉它“我还在”。每签到一次，时钟就重新开始。',
    alarm: '警报',
    alarmDef: '所有者没有按时签到时拉响：在计划交给继承人之前，这是最后一段可以回应的时间。',
    guardian: '守护人',
    guardianDef:
      '所有者信任、可以替他确认的人。足够多的守护人一起，可以确认所有者已经离世；如果所有者丢了钱包，也可以把他的资产转到新钱包。',
    xlayer: 'X Layer',
    xlayerDef: '保存这份计划的公共网络。那里发生的一切，任何人都可以查到。',
  },
);
