import { defineMessages } from '@/i18n/core';

/**
 * The vault page's first sentence, for the owner and for a visitor: what is true now and what happens next, in plain
 * words. "Released" never says the assets moved: they stay in the owner's wallet until someone delivers them.
 */
export const messages = defineMessages(
  {
    ownerActive: 'Safe. You last checked in on {date}. Check in again before {until} and nothing changes.',
    ownerLate:
      'You have not checked in since {since}. Since {date} anyone may raise the alarm; check in now and nothing changes.',
    ownerGrace:
      'An alarm was raised on {date}. Check in before {until} to cancel it, or your heirs can receive the assets.',
    ownerDue: 'The time to cancel the alarm ended on {date}.',
    ownerRecovery: 'Your guardians started a recovery on {date}. If you are here, check in before {until} to stop it.',
    ownerRecoveryDue: 'The time to stop the recovery ended on {date}.',
    ownerReleasedInherit: 'On {date} the vault was released to your heirs. Anyone can now deliver the assets to them.',
    ownerReleasedRecover:
      'On {date} the vault was released to the recovery wallet your guardians chose. Anyone can now deliver the assets there.',
    ownerReleasedInheritDone:
      'On {date} the vault was released to your heirs, and its assets have been delivered to them.',
    ownerReleasedRecoverDone:
      'On {date} the vault was released to the recovery wallet your guardians chose, and its assets have been delivered there.',
    ownerReleasedInheritEmpty:
      'On {date} the vault was released to your heirs. It covered no assets, so there was nothing to deliver.',
    ownerReleasedRecoverEmpty:
      'On {date} the vault was released to the recovery wallet your guardians chose. It covered no assets, so there was nothing to deliver.',
    ownerExpired: 'This Drill expired on {date}. Nothing more can happen in it.',
    guestActive:
      'Safe. The owner last checked in on {date}. Until {until}, no alarm can be raised and the heirs get nothing.',
    guestLate: 'The owner has not checked in since {since}. Since {date} anyone may raise the alarm.',
    guestGrace:
      'An alarm was raised on {date}. If the owner does not check in before {until}, the heirs can receive the assets.',
    guestDue: 'The time to cancel the alarm ended on {date}.',
    guestRecovery: 'The guardians started a recovery on {date}. The owner can stop it by checking in before {until}.',
    guestRecoveryDue: 'The time to stop the recovery ended on {date}.',
    guestReleasedInherit: 'On {date} the vault was released to the heirs. Anyone can now deliver the assets to them.',
    guestReleasedRecover:
      'On {date} the vault was released to the recovery wallet the guardians chose. Anyone can now deliver the assets there.',
    guestReleasedInheritDone:
      'On {date} the vault was released to the heirs, and its assets have been delivered to them.',
    guestReleasedRecoverDone:
      'On {date} the vault was released to the recovery wallet the guardians chose, and its assets have been delivered there.',
    guestReleasedInheritEmpty:
      'On {date} the vault was released to the heirs. It covered no assets, so there was nothing to deliver.',
    guestReleasedRecoverEmpty:
      'On {date} the vault was released to the recovery wallet the guardians chose. It covered no assets, so there was nothing to deliver.',
    guestExpired: 'This Drill expired on {date}. Nothing more can happen in it.',
  },
  {
    ownerActive:
      'An\u00a0toàn. Bạn điểm\u00a0danh lần gần\u00a0nhất vào {date}. Hãy điểm\u00a0danh lại trước {until} thì mọi thứ giữ nguyên.',
    ownerLate:
      'Bạn chưa điểm\u00a0danh từ {since}. Từ {date}, bất\u00a0kỳ ai cũng có thể báo\u00a0động; điểm\u00a0danh ngay bây giờ thì mọi thứ giữ nguyên.',
    ownerGrace:
      'Báo\u00a0động đã được bật vào {date}. Hãy điểm\u00a0danh trước {until} để huỷ, nếu không người\u00a0thừa\u00a0kế có thể nhận tài\u00a0sản.',
    ownerDue: 'Thời\u00a0gian huỷ báo\u00a0động đã hết vào {date}.',
    ownerRecovery:
      'Người\u00a0giám\u00a0hộ của bạn đã bắt\u00a0đầu khôi\u00a0phục vào {date}. Nếu bạn vẫn ở đây, hãy điểm\u00a0danh trước {until} để ngăn\u00a0lại.',
    ownerRecoveryDue: 'Thời\u00a0gian ngăn khôi\u00a0phục đã hết vào {date}.',
    ownerReleasedInherit:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho người\u00a0thừa\u00a0kế của bạn. Giờ ai cũng có thể chuyển tài\u00a0sản tới họ.',
    ownerReleasedRecover:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho ví\u00a0khôi\u00a0phục do người\u00a0giám\u00a0hộ của bạn chọn. Giờ ai cũng có thể chuyển tài\u00a0sản tới ví đó.',
    ownerReleasedInheritDone:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế của bạn, và tài\u00a0sản đã được chuyển tới họ.',
    ownerReleasedRecoverDone:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do người\u00a0giám\u00a0hộ của bạn chọn, và tài\u00a0sản đã được chuyển tới ví đó.',
    ownerReleasedInheritEmpty:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế của bạn. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    ownerReleasedRecoverEmpty:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do người\u00a0giám\u00a0hộ của bạn chọn. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    ownerExpired: 'Drill này đã hết\u00a0hạn vào {date}. Không còn gì xảy\u00a0ra được nữa.',
    guestActive:
      'An\u00a0toàn. Chủ\u00a0vault điểm\u00a0danh gần\u00a0nhất vào {date}. Trước {until} chưa thể báo\u00a0động, người\u00a0thừa\u00a0kế chưa nhận gì.',
    guestLate: 'Chủ\u00a0vault chưa điểm\u00a0danh từ {since}. Từ {date}, bất\u00a0kỳ ai cũng có thể báo\u00a0động.',
    guestGrace:
      'Báo\u00a0động đã được bật vào {date}. Nếu chủ\u00a0vault không điểm\u00a0danh trước {until}, người\u00a0thừa\u00a0kế có thể nhận tài\u00a0sản.',
    guestDue: 'Thời\u00a0gian huỷ báo\u00a0động đã hết vào {date}.',
    guestRecovery:
      'Các người\u00a0giám\u00a0hộ đã bắt\u00a0đầu khôi\u00a0phục vào {date}. Chủ\u00a0vault có thể ngăn\u00a0lại bằng cách điểm\u00a0danh trước {until}.',
    guestRecoveryDue: 'Thời\u00a0gian ngăn khôi\u00a0phục đã hết vào {date}.',
    guestReleasedInherit:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho người\u00a0thừa\u00a0kế. Giờ ai cũng có thể chuyển tài\u00a0sản tới họ.',
    guestReleasedRecover:
      'Từ {date}, đã tới lúc vault trao tài\u00a0sản cho ví\u00a0khôi\u00a0phục do các người\u00a0giám\u00a0hộ chọn. Giờ ai cũng có thể chuyển tài\u00a0sản tới ví đó.',
    guestReleasedInheritDone:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế, và tài\u00a0sản đã được chuyển tới họ.',
    guestReleasedRecoverDone:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do các người\u00a0giám\u00a0hộ chọn, và tài\u00a0sản đã được chuyển tới ví đó.',
    guestReleasedInheritEmpty:
      'Ngày {date} vault đã được trao cho người\u00a0thừa\u00a0kế. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    guestReleasedRecoverEmpty:
      'Ngày {date} vault đã được trao cho ví\u00a0khôi\u00a0phục do các người\u00a0giám\u00a0hộ chọn. Vault không phủ tài\u00a0sản nào, nên không có gì để chuyển.',
    guestExpired: 'Drill này đã hết\u00a0hạn vào {date}. Không còn gì xảy\u00a0ra được nữa.',
  },
  {
    ownerActive: '一切安好。你上次签到是在 {date}。在 {until} 之前再签到一次，一切照旧。',
    ownerLate: '你自 {since} 起就没有签到。从 {date} 起，任何人都可以拉响警报；现在签到，一切照旧。',
    ownerGrace: '警报已于 {date} 拉响。在 {until} 之前签到即可取消，否则你的继承人就可以收到这些资产。',
    ownerDue: '取消警报的期限已于 {date} 结束。',
    ownerRecovery: '你的守护人已于 {date} 发起恢复。如果你还在，请在 {until} 之前签到，阻止这次恢复。',
    ownerRecoveryDue: '阻止恢复的期限已于 {date} 结束。',
    ownerReleasedInherit: '金库已于 {date} 释放给你的继承人。现在任何人都可以把资产交到他们手中。',
    ownerReleasedRecover: '金库已于 {date} 释放给你的守护人选定的恢复钱包。现在任何人都可以把资产送到那里。',
    ownerReleasedInheritDone: '金库已于 {date} 释放给你的继承人，资产也已经交到他们手中。',
    ownerReleasedRecoverDone: '金库已于 {date} 释放给你的守护人选定的恢复钱包，资产也已经送到那里。',
    ownerReleasedInheritEmpty: '金库已于 {date} 释放给你的继承人。它没有覆盖任何资产，所以没有需要交付的东西。',
    ownerReleasedRecoverEmpty:
      '金库已于 {date} 释放给你的守护人选定的恢复钱包。它没有覆盖任何资产，所以没有需要交付的东西。',
    ownerExpired: '这次演练已于 {date} 过期，之后不会再发生任何事。',
    guestActive: '一切安好。所有者上次签到是在 {date}。在 {until} 之前，没有人能拉响警报，继承人也拿不到任何东西。',
    guestLate: '所有者自 {since} 起就没有签到。从 {date} 起，任何人都可以拉响警报。',
    guestGrace: '警报已于 {date} 拉响。如果所有者在 {until} 之前没有签到，继承人就可以收到这些资产。',
    guestDue: '取消警报的期限已于 {date} 结束。',
    guestRecovery: '守护人已于 {date} 发起恢复。所有者只要在 {until} 之前签到，就能阻止这次恢复。',
    guestRecoveryDue: '阻止恢复的期限已于 {date} 结束。',
    guestReleasedInherit: '金库已于 {date} 释放给继承人。现在任何人都可以把资产交到他们手中。',
    guestReleasedRecover: '金库已于 {date} 释放给守护人选定的恢复钱包。现在任何人都可以把资产送到那里。',
    guestReleasedInheritDone: '金库已于 {date} 释放给继承人，资产也已经交到他们手中。',
    guestReleasedRecoverDone: '金库已于 {date} 释放给守护人选定的恢复钱包，资产也已经送到那里。',
    guestReleasedInheritEmpty: '金库已于 {date} 释放给继承人。它没有覆盖任何资产，所以没有需要交付的东西。',
    guestReleasedRecoverEmpty:
      '金库已于 {date} 释放给守护人选定的恢复钱包。它没有覆盖任何资产，所以没有需要交付的东西。',
    guestExpired: '这次演练已于 {date} 过期，之后不会再发生任何事。',
  },
);

export type StandingKey = keyof typeof messages.en;
