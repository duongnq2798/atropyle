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
    checkInDef: 'The owner saying "I am still here". Each check-in starts the clock again.',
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
    checkInDef: 'Chủ vault báo "Tôi vẫn còn đây". Mỗi lần điểm danh, đồng hồ đếm lại từ đầu.',
    alarm: 'Báo động',
    alarmDef:
      'Bật lên khi chủ vault trễ hạn điểm danh: khoảng thời gian cuối để trả lời trước khi kế hoạch được trao cho người thừa kế.',
    guardian: 'Người giám hộ',
    guardianDef:
      'Người được chủ vault tin cậy để xác nhận. Đủ số người cùng đồng ý thì có thể xác nhận chủ vault đã qua đời, hoặc chuyển tài sản sang ví mới nếu chủ vault mất ví.',
    xlayer: 'X Layer',
    xlayerDef: 'Mạng công khai nơi kế hoạch được lưu. Ai cũng tra được những gì xảy ra trên đó.',
  },
);
