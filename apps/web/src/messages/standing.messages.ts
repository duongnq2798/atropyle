import { defineMessages } from '@/i18n/core';

/**
 * The vault page's first sentence, for the owner and for a visitor: what is true now and what happens next, in plain
 * words. "Released" never says the assets moved: they stay in the owner's wallet until someone delivers them.
 */
export const messages = defineMessages(
  {
    ownerActive:
      'Safe. You last checked in on {date}. Check in again before {until} and nothing changes: no alarm, and nothing goes to your heirs.',
    ownerLate:
      'You have been silent since {since}. Since {date} anyone may raise the alarm; check in now to say “I’m still here” and nothing changes.',
    ownerGrace:
      'An alarm was raised on {date}. Check in before {until} to cancel it; if you stay silent, your heirs can receive the assets.',
    ownerGraceGuarded:
      'An alarm was raised on {date}. Check in before {until} to cancel it; if you stay silent, your heirs can receive the assets once enough guardians confirm, or after a longer silence.',
    ownerDue: 'You did not answer the alarm: the time to cancel it ended on {date}.',
    ownerRecovery:
      'On {date} your guardians asked to move every covered asset to a new wallet, in case you lost access to this one. If you are here, check in before {until} to stop it.',
    ownerRecoveryDue: 'You did not stop the recovery: the time to do so ended on {date}.',
    ownerReleasedInherit:
      'Released to your heirs on {date}. The assets stay in your wallet until someone delivers them. Anyone can now deliver them, and only your heirs receive them.',
    ownerReleasedRecover:
      'Released on {date} to the recovery wallet your guardians chose. The assets stay in this wallet until someone delivers them. Anyone can now deliver them, and only that wallet receives them.',
    ownerReleasedInheritDone: 'Released to your heirs on {date}, and the assets have been delivered to them.',
    ownerReleasedRecoverDone:
      'Released on {date} to the recovery wallet your guardians chose, and the assets have been delivered there.',
    ownerReleasedInheritEmpty:
      'Released to your heirs on {date}. It covered no assets, so there was nothing to deliver.',
    ownerReleasedRecoverEmpty:
      'Released on {date} to the recovery wallet your guardians chose. It covered no assets, so there was nothing to deliver.',
    ownerExpired: 'This Drill ended on {date}. It was a rehearsal: nothing more can happen in it.',
    guestActive:
      'Safe. The owner last checked in on {date}. If they stay silent until {until}, an alarm can be raised; the heirs receive nothing before that.',
    guestLate:
      'The owner has been silent since {since}. Since {date} anyone may raise the alarm; the owner can still cancel it by checking in.',
    guestGrace:
      'An alarm was raised on {date}. If the owner does not check in before {until}, the heirs can receive the assets.',
    guestGraceGuarded:
      'An alarm was raised on {date}. If the owner does not check in before {until}, the heirs can receive the assets once enough guardians confirm, or after a longer silence.',
    guestDue: 'The owner did not answer the alarm: the time to cancel it ended on {date}.',
    guestRecovery:
      'On {date} the guardians asked to move every covered asset to a new wallet, for an owner who lost access to theirs. The owner can stop it by checking in before {until}.',
    guestRecoveryDue: 'The owner did not stop the recovery: the time to do so ended on {date}.',
    guestReleasedInherit:
      'Released to the heirs on {date}. The assets stay in the owner’s wallet until someone delivers them. Anyone can now deliver them, and only the heirs receive them.',
    guestReleasedRecover:
      'Released on {date} to the recovery wallet the guardians chose. The assets stay in the owner’s wallet until someone delivers them. Anyone can now deliver them, and only that wallet receives them.',
    guestReleasedInheritDone: 'Released to the heirs on {date}, and the assets have been delivered to them.',
    guestReleasedRecoverDone:
      'Released on {date} to the recovery wallet the guardians chose, and the assets have been delivered there.',
    guestReleasedInheritEmpty:
      'Released to the heirs on {date}. It covered no assets, so there was nothing to deliver.',
    guestReleasedRecoverEmpty:
      'Released on {date} to the recovery wallet the guardians chose. It covered no assets, so there was nothing to deliver.',
    guestExpired: 'This Drill ended on {date}. It was a rehearsal: nothing more can happen in it.',
  },
  {
    ownerActive:
      'An\u00a0toàn. Bạn điểm\u00a0danh lần gần\u00a0nhất vào {date}. Hãy điểm\u00a0danh lại trước {until} thì mọi thứ giữ nguyên: không có báo\u00a0động, và người\u00a0thừa\u00a0kế chưa nhận gì.',
    ownerLate:
      'Bạn đã im\u00a0lặng từ {since}. Từ {date}, bất\u00a0kỳ ai cũng có thể báo\u00a0động; hãy điểm\u00a0danh ngay để nói “Tôi vẫn ở đây” thì mọi thứ giữ nguyên.',
    ownerGrace:
      'Báo\u00a0động đã được bật vào {date}. Hãy điểm\u00a0danh trước {until} để huỷ; nếu bạn vẫn im\u00a0lặng, người\u00a0thừa\u00a0kế có thể nhận tài\u00a0sản.',
    ownerGraceGuarded:
      'Báo\u00a0động đã được bật vào {date}. Hãy điểm\u00a0danh trước {until} để huỷ; nếu bạn vẫn im\u00a0lặng, người\u00a0thừa\u00a0kế có thể nhận tài\u00a0sản khi đủ người\u00a0giám\u00a0hộ xác\u00a0nhận, hoặc sau một khoảng im\u00a0lặng dài hơn.',
    ownerDue: 'Bạn đã không trả lời báo\u00a0động: thời\u00a0gian huỷ đã hết vào {date}.',
    ownerRecovery:
      'Ngày {date}, người\u00a0giám\u00a0hộ của bạn đã yêu\u00a0cầu chuyển mọi tài\u00a0sản được phủ sang một ví mới, phòng khi bạn mất quyền vào ví này. Nếu bạn vẫn ở đây, hãy điểm\u00a0danh trước {until} để ngăn\u00a0lại.',
    ownerRecoveryDue: 'Bạn đã không ngăn khôi\u00a0phục: thời\u00a0gian để ngăn đã hết vào {date}.',
    ownerReleasedInherit:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho người\u00a0thừa\u00a0kế của bạn. Tài\u00a0sản vẫn nằm trong ví của bạn cho tới khi có người chuyển. Giờ ai cũng có thể chuyển, và chỉ người\u00a0thừa\u00a0kế nhận.',
    ownerReleasedRecover:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho ví\u00a0khôi\u00a0phục do người\u00a0giám\u00a0hộ của bạn chọn. Tài\u00a0sản vẫn nằm trong ví này cho tới khi có người chuyển. Giờ ai cũng có thể chuyển, và chỉ ví đó nhận.',
    ownerReleasedInheritDone:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế của bạn, và tài\u00a0sản đã được chuyển tới họ.',
    ownerReleasedRecoverDone:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do người\u00a0giám\u00a0hộ của bạn chọn, và tài\u00a0sản đã được chuyển tới ví đó.',
    ownerReleasedInheritEmpty:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế của bạn. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    ownerReleasedRecoverEmpty:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do người\u00a0giám\u00a0hộ của bạn chọn. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    ownerExpired:
      'Drill này đã hết\u00a0hạn vào {date}. Nó chỉ là một bản diễn\u00a0tập: không còn gì xảy\u00a0ra được nữa.',
    guestActive:
      'An\u00a0toàn. Chủ\u00a0vault điểm\u00a0danh lần gần\u00a0nhất vào {date}. Nếu họ im\u00a0lặng tới {until}, sẽ có thể báo\u00a0động; trước lúc đó người\u00a0thừa\u00a0kế không nhận gì.',
    guestLate:
      'Chủ\u00a0vault đã im\u00a0lặng từ {since}. Từ {date}, bất\u00a0kỳ ai cũng có thể báo\u00a0động; chủ\u00a0vault vẫn huỷ được bằng cách điểm\u00a0danh.',
    guestGrace:
      'Báo\u00a0động đã được bật vào {date}. Nếu chủ\u00a0vault không điểm\u00a0danh trước {until}, người\u00a0thừa\u00a0kế có thể nhận tài\u00a0sản.',
    guestGraceGuarded:
      'Báo\u00a0động đã được bật vào {date}. Nếu chủ\u00a0vault không điểm\u00a0danh trước {until}, người\u00a0thừa\u00a0kế có thể nhận tài\u00a0sản khi đủ người\u00a0giám\u00a0hộ xác\u00a0nhận, hoặc sau một khoảng im\u00a0lặng dài hơn.',
    guestDue: 'Chủ\u00a0vault đã không trả lời báo\u00a0động: thời\u00a0gian huỷ đã hết vào {date}.',
    guestRecovery:
      'Ngày {date}, các người\u00a0giám\u00a0hộ đã yêu\u00a0cầu chuyển mọi tài\u00a0sản được phủ sang một ví mới, cho trường\u00a0hợp chủ\u00a0vault mất quyền vào ví cũ. Chủ\u00a0vault có thể ngăn\u00a0lại bằng cách điểm\u00a0danh trước {until}.',
    guestRecoveryDue: 'Chủ\u00a0vault đã không ngăn khôi\u00a0phục: thời\u00a0gian để ngăn đã hết vào {date}.',
    guestReleasedInherit:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho người\u00a0thừa\u00a0kế. Tài\u00a0sản vẫn nằm trong ví của chủ\u00a0vault cho tới khi có người chuyển. Giờ ai cũng có thể chuyển, và chỉ người\u00a0thừa\u00a0kế nhận.',
    guestReleasedRecover:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho ví\u00a0khôi\u00a0phục do các người\u00a0giám\u00a0hộ chọn. Tài\u00a0sản vẫn nằm trong ví của chủ\u00a0vault cho tới khi có người chuyển. Giờ ai cũng có thể chuyển, và chỉ ví đó nhận.',
    guestReleasedInheritDone:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế, và tài\u00a0sản đã được chuyển tới họ.',
    guestReleasedRecoverDone:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do các người\u00a0giám\u00a0hộ chọn, và tài\u00a0sản đã được chuyển tới ví đó.',
    guestReleasedInheritEmpty:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    guestReleasedRecoverEmpty:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do các người\u00a0giám\u00a0hộ chọn. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    guestExpired:
      'Drill này đã hết\u00a0hạn vào {date}. Nó chỉ là một bản diễn\u00a0tập: không còn gì xảy\u00a0ra được nữa.',
  },
);

export type StandingKey = keyof typeof messages.en;
