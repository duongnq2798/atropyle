import { defineMessages } from '@/i18n/core';

export const messages = defineMessages(
  {
    pageTitle: 'Vault',
    loading: 'Reading the vault from X\u00a0Layer…',
    missingTitle: 'Open a vault',
    missingBody: 'Paste the address of a vault to see its plan, its state and what your wallet can do in it.',
    openLabel: 'Vault address',
    open: 'Open',
    openInvalid: 'This is not an address. It starts with 0x and has 40 more characters.',
    notRegistered: 'This address is not a vault created by the Atropyle factory this site uses.',
    notRegisteredHelp:
      'It may copy how a vault answers. Do not approve anything to it, and do not sign anything for it. Check the address with whoever gave it to you.',
    realVault: 'Real vault',
    kindDrill: 'Drill',
    lastAlive: 'Last check-in',
    nextAlarm: 'An alarm can be raised',
    nextRelease: 'The assets can be released',
    nextDrillExpiry: 'The Drill expires',
    nextReleaseDue: 'Release to the heirs allowed',
    nextReleaseDueRecover: 'Release to the recovery wallet allowed',
    nextReleased: 'Released to the heirs',
    nextReleasedRecover: 'Released to the recovery wallet',
    expired: 'This Drill has expired. Nothing more can happen in it.',
    recoveryPending:
      'A recovery is pending. If it is not stopped, every asset the plan covers goes to this wallet, chosen by the guardians:',
    windowEnds: 'The time to stop it ends',
    recoveryStopOwner: 'You can stop it by checking in before then.',
    recoveryStopOther: 'The owner can stop it by checking in before then.',
    verify: 'Verify this vault',
    explorer: 'See it on {name}',
    refresh: 'Refresh',
    asOf: 'As of block {block}.',
    threadPredicted: 'What the rules allow now: {state}',
    postsInherit: '{lit} of {n} guardians have confirmed; {k} are needed.',
    postsRecover: '{lit} of {n} guardians voted for this recovery wallet; {k} are needed.',
    predictedActive: 'The rules now end the alarm. Nobody has asked for it yet.',
    predictedGrace: 'The rules now allow the alarm. Nobody has raised it yet.',
    predictedRecovery: 'The rules now allow the recovery to start. Nobody has started it yet.',
    predictedReleasedInherit: 'The rules now let the vault pass to the heirs. Nobody has asked for it yet.',
    predictedReleasedRecover: 'The rules now let the vault pass to the recovery wallet. Nobody has asked for it yet.',
    movedActive: 'Alarm ended at block {block}.',
    movedGrace: 'Alarm raised at block {block}.',
    movedRecovery: 'Recovery started at block {block}.',
    movedReleasedInherit: 'Released to the heirs at block {block}.',
    movedReleasedRecover: 'Released to the recovery wallet at block {block}.',
    rolesLabel: 'Your roles in this vault',
    rolePanelLabel: 'What you can do in this vault',
    panelLoading: 'Opening your part of the vault…',
    roles: 'Your roles here: {roles}.',
    planTitle: 'The plan',
    owner: 'Owner',
    heirs: 'Heirs',
    guardians: 'Guardians',
    guardiansNone: 'No guardians.',
    guardiansK: '{k} of {n} must confirm.',
    recoveryPowerOwner:
      'Wallet recovery is on: {k} of {n} guardians acting together can move 100% of the covered assets to any wallet they choose. You can stop it only by checking in before the {window} alarm window ends.',
    recoveryPowerOther:
      'Wallet recovery is on: {k} of {n} guardians acting together can move 100% of the covered assets to any wallet they choose. The owner can stop it only by checking in before the {window} alarm window ends.',
    timingLine:
      'Check in every {period} to say “I’m still here”. After {threshold} missed check-ins anyone can raise an alarm; the owner then has {window} to cancel it by checking in.',
    assets: 'Assets',
    coverageLow: 'The vault can move only part of some assets. The heirs would receive less than the owner holds.',
    noAssets: 'No assets.',
    nftId: 'id {id}',
    untrustedNote:
      'Names in the typewriter font come from each token’s own contract, and anyone can write anything there. To know which token it really is, check its contract address under “For engineers”.',
    guestTitle: 'Are you a guardian or an heir?',
    guestBody:
      'A guardian is a person the owner trusts to confirm; an heir is a person who receives. Connect the wallet the owner named here to see what it lets you do, step by step.',
    guestConnect: 'Connect your wallet',
    guestTitleConnected: 'Help this vault move on',
    guestTitleIdle: 'You are watching this vault',
    deliveredTitle: 'Delivered to the heirs',
    deliveredTitleRecover: 'Delivered to the recovery wallet',
    noRole:
      'This wallet has no role here. Anyone can move a vault on when its rules allow; the assets only ever go to the heirs.',
    noRoleRecover:
      'This wallet has no role here. Anyone can move a vault on when its rules allow; the assets only ever go to the recovery wallet the guardians chose.',
    anyone:
      'Anyone can raise the alarm or deliver the assets once the vault is released; the assets go to the heirs, not to you.',
    anyoneRecover:
      'Anyone can raise the alarm or deliver the assets once the vault is released; the assets go to the recovery wallet the guardians chose, not to you.',
    recoveryTo: 'The vault was released to the recovery wallet chosen by the guardians:',
    pokeHelp:
      'If the owner has missed their check-ins, anyone can raise the alarm or move the vault to its next step: you, or a keeper, an automatic courier that anyone can run, so no one can block it. The owner can still cancel an alarm by checking in.',
    pokeHelpRecovery:
      'The guardians agree on a recovery wallet. This starts the recovery; the owner can still cancel it by checking in before its window ends. Nothing comes to your wallet.',
    pokeHelpEnd:
      'The guardians no longer agree on a recovery wallet, and the owner is not late. This ends the alarm; nothing comes to your wallet.',
    pokeHelpRelease:
      'The time to cancel the alarm is over. This passes the vault to the heirs named in the plan; nothing comes to your wallet.',
    pokeHelpReleaseRecover:
      'The time to cancel the recovery is over. This passes the vault to the recovery wallet the guardians chose; nothing comes to your wallet.',
    poke: 'Raise the alarm',
    pokeEnd: 'End the alarm',
    pokeRecovery: 'Start the recovery',
    pokeReleaseInherit: 'Release to the heirs',
    pokeReleaseRecover: 'Release to the recovery wallet',
    deliverHelp:
      'The vault is released. Deliver sends every asset to the heirs, as the vault was set up. Nothing comes to your wallet.',
    deliverHelpRecover:
      'Deliver sends every covered asset from the owner’s wallet to the recovery wallet above. Nothing comes to your wallet.',
    deliver: 'Deliver the assets',
    nothingToDo: 'Nothing needs doing in this vault right now.',
    ownerTitle: 'Your vault',
    ownerPublic:
      'Signed by you, the alarm anyone else could raise is a check-in instead: it cancels any alarm and keeps the vault with you. The top of this page says where your vault stands.',
    transfersTitle: 'Transfers',
    noTransfers: 'No transfers.',
    sent: 'Sent',
    failed: 'Failed',
    failedHelp:
      'A failed transfer means the token refused it, for example because the owner moved the tokens or removed the allowance.',
    viewTx: 'Transaction on {name}',
  },
  {
    pageTitle: 'Vault',
    loading: 'Đang đọc vault từ X\u00a0Layer…',
    missingTitle: 'Mở một vault',
    missingBody:
      'Dán địa\u00a0chỉ của một vault để xem kế\u00a0hoạch, trạng\u00a0thái, và ví của bạn làm được gì ở đó.',
    openLabel: 'Địa\u00a0chỉ vault',
    open: 'Mở',
    openInvalid: 'Đây không phải một địa chỉ. Địa chỉ bắt đầu bằng 0x và có thêm 40 ký tự.',
    notRegistered: 'Địa chỉ này không phải vault do factory Atropyle mà site này dùng tạo ra.',
    notRegisteredHelp:
      'Nó có thể bắt chước cách một vault trả lời. Đừng approve gì cho nó, và đừng ký gì cho nó. Hãy hỏi lại người đã đưa bạn địa chỉ này.',
    realVault: 'Vault\u00a0thật',
    kindDrill: 'Drill (bản diễn\u00a0tập)',
    lastAlive: 'Lần điểm\u00a0danh gần\u00a0nhất',
    nextAlarm: 'Có thể báo\u00a0động',
    nextRelease: 'Có thể trao tài\u00a0sản',
    nextDrillExpiry: 'Drill hết\u00a0hạn',
    nextReleaseDue: 'Có thể trao cho người\u00a0thừa\u00a0kế',
    nextReleaseDueRecover: 'Có thể trao cho ví\u00a0khôi\u00a0phục',
    nextReleased: 'Đã tới lúc trao cho người\u00a0thừa\u00a0kế',
    nextReleasedRecover: 'Đã tới lúc trao cho ví\u00a0khôi\u00a0phục',
    expired: 'Drill này đã hết hạn. Không còn gì xảy ra được nữa.',
    recoveryPending:
      'Đang chờ khôi phục. Nếu không bị ngăn lại, mọi tài sản trong kế hoạch sẽ chuyển tới ví này, do các người giám hộ chọn:',
    windowEnds: 'Thời\u00a0gian để ngăn\u00a0lại kết\u00a0thúc',
    recoveryStopOwner: 'Bạn có thể ngăn lại bằng cách điểm danh trước lúc đó.',
    recoveryStopOther: 'Chủ vault có thể ngăn lại bằng cách điểm danh trước lúc đó.',
    verify: 'Kiểm\u00a0tra vault này',
    explorer: 'Xem trên {name}',
    refresh: 'Làm\u00a0mới',
    asOf: 'Tính đến block {block}.',
    threadPredicted: 'Luật cho phép lúc\u00a0này: {state}',
    postsInherit: '{lit} trên {n} người giám hộ đã xác nhận; cần {k} người.',
    postsRecover: '{lit} trên {n} người giám hộ đã bầu cho ví khôi phục này; cần {k} người.',
    predictedActive: 'Luật giờ cho phép kết\u00a0thúc báo\u00a0động. Chưa ai yêu\u00a0cầu.',
    predictedGrace: 'Luật giờ cho phép báo\u00a0động. Chưa ai bật nó.',
    predictedRecovery: 'Luật giờ cho phép bắt\u00a0đầu khôi\u00a0phục. Chưa ai bắt\u00a0đầu.',
    predictedReleasedInherit:
      'Luật giờ cho phép vault trao tài\u00a0sản cho người\u00a0thừa\u00a0kế. Chưa ai yêu\u00a0cầu.',
    predictedReleasedRecover:
      'Luật giờ cho phép vault trao tài\u00a0sản cho ví\u00a0khôi\u00a0phục. Chưa ai yêu\u00a0cầu.',
    movedActive: 'Báo\u00a0động đã kết\u00a0thúc ở block {block}.',
    movedGrace: 'Đã báo\u00a0động ở block {block}.',
    movedRecovery: 'Khôi\u00a0phục đã bắt\u00a0đầu ở block {block}.',
    movedReleasedInherit: 'Đã tới lúc vault trao tài\u00a0sản cho người\u00a0thừa\u00a0kế, từ block {block}.',
    movedReleasedRecover: 'Đã tới lúc vault trao tài\u00a0sản cho ví\u00a0khôi\u00a0phục, từ block {block}.',
    rolesLabel: 'Vai\u00a0trò của bạn trong vault này',
    rolePanelLabel: 'Những việc bạn có thể làm trong vault này',
    panelLoading: 'Đang mở phần của bạn trong vault…',
    roles: 'Vai trò của bạn ở đây: {roles}.',
    planTitle: 'Kế\u00a0hoạch',
    owner: 'Chủ\u00a0vault',
    heirs: 'Người\u00a0thừa\u00a0kế',
    guardians: 'Người\u00a0giám\u00a0hộ',
    guardiansNone: 'Không có người giám hộ.',
    guardiansK: 'Cần {k} trên {n} người xác nhận.',
    recoveryPowerOwner:
      'Đã bật khôi phục ví: {k} trên {n} người giám hộ cùng hành động thì có thể chuyển 100% tài sản vault đang phủ sang bất kỳ ví nào họ chọn. Bạn chỉ có thể ngăn lại bằng cách điểm danh trước khi hết thời gian báo động {window}.',
    recoveryPowerOther:
      'Đã bật khôi phục ví: {k} trên {n} người giám hộ cùng hành động thì có thể chuyển 100% tài sản vault đang phủ sang bất kỳ ví nào họ chọn. Chủ vault chỉ có thể ngăn lại bằng cách điểm danh trước khi hết thời gian báo động {window}.',
    timingLine:
      'Điểm danh mỗi {period} để nói “Tôi vẫn ở đây”. Sau {threshold} lần bỏ lỡ, bất kỳ ai cũng có thể báo động; khi đó chủ vault còn {window} để huỷ bằng cách điểm danh.',
    assets: 'Tài\u00a0sản',
    coverageLow: 'Vault chỉ chuyển được một phần của vài tài sản. Người thừa kế sẽ nhận ít hơn số chủ đang giữ.',
    noAssets: 'Không có tài sản.',
    nftId: 'id {id}',
    untrustedNote:
      'Tên in kiểu chữ máy đánh chữ do chính hợp đồng token khai, và ai cũng viết gì vào đó được. Muốn biết chắc đó là token nào, hãy xem địa chỉ hợp đồng trong mục “Dành cho kỹ\u00a0sư”.',
    guestTitle: 'Bạn là người\u00a0giám\u00a0hộ hay người\u00a0thừa\u00a0kế?',
    guestBody:
      'Người giám hộ là người chủ vault tin để xác nhận; người thừa kế là người nhận. Kết nối ví mà chủ vault đã ghi tên ở đây để xem ví đó cho bạn làm gì, từng bước một.',
    guestConnect: 'Kết\u00a0nối ví của bạn',
    guestTitleConnected: 'Giúp vault này đi tiếp',
    guestTitleIdle: 'Bạn đang theo\u00a0dõi vault này',
    deliveredTitle: 'Đã chuyển tới người\u00a0thừa\u00a0kế',
    deliveredTitleRecover: 'Đã chuyển tới ví\u00a0khôi\u00a0phục',
    noRole:
      'Ví này không có vai trò ở đây. Ai cũng có thể đưa vault sang bước tiếp khi luật cho phép; tài sản chỉ đi tới người thừa kế.',
    noRoleRecover:
      'Ví này không có vai trò ở đây. Ai cũng có thể đưa vault sang bước tiếp khi luật cho phép; tài sản chỉ đi tới ví khôi phục do các người giám hộ chọn.',
    anyone:
      'Ai cũng có thể báo động, hoặc chuyển tài sản khi đã tới lúc trao cho người thừa kế; tài sản đi tới họ, không phải cho bạn.',
    anyoneRecover:
      'Ai cũng có thể báo động, hoặc chuyển tài sản khi đã tới lúc trao cho ví khôi phục do các người giám hộ chọn; tài sản đi tới ví đó, không phải cho bạn.',
    recoveryTo: 'Đã tới lúc vault trao tài sản cho ví khôi phục do các người giám hộ chọn:',
    pokeHelp:
      'Nếu chủ vault đã bỏ lỡ các lần điểm danh, ai cũng có thể báo động hoặc đưa vault sang bước kế tiếp: bạn, hoặc một keeper, người đưa thư tự động mà ai cũng chạy được, nên không ai chặn được. Chủ vault vẫn huỷ được báo động bằng cách điểm danh.',
    pokeHelpRecovery:
      'Các người giám hộ đã thống nhất một ví khôi phục. Giao dịch này bắt đầu khôi phục; chủ vault vẫn huỷ được bằng cách điểm danh trước khi hết thời hạn. Ví của bạn không nhận gì.',
    pokeHelpEnd:
      'Các người giám hộ không còn thống nhất một ví khôi phục, và chủ vault chưa trễ hạn. Giao dịch này kết thúc báo động; ví của bạn không nhận gì.',
    pokeHelpRelease:
      'Thời gian huỷ báo động đã hết. Giao dịch này trao vault cho những người thừa kế trong kế hoạch; ví của bạn không nhận gì.',
    pokeHelpReleaseRecover:
      'Thời gian huỷ khôi phục đã hết. Giao dịch này trao vault cho ví khôi phục do các người giám hộ chọn; ví của bạn không nhận gì.',
    poke: 'Báo\u00a0động',
    pokeEnd: 'Kết\u00a0thúc báo\u00a0động',
    pokeRecovery: 'Bắt\u00a0đầu khôi\u00a0phục',
    pokeReleaseInherit: 'Trao cho người\u00a0thừa\u00a0kế',
    pokeReleaseRecover: 'Trao cho ví\u00a0khôi\u00a0phục',
    deliverHelp:
      'Đã tới lúc vault trao tài sản. Dùng nút Chuyển tài sản để gửi mọi tài sản tới người thừa kế, đúng như vault đã được thiết lập. Ví của bạn không nhận gì.',
    deliverHelpRecover:
      'Dùng nút Chuyển tài sản để gửi mọi tài sản được phủ từ ví của chủ vault sang ví khôi phục ở trên. Ví của bạn không nhận gì.',
    deliver: 'Chuyển tài\u00a0sản',
    nothingToDo: 'Lúc này vault không cần ai làm gì.',
    ownerTitle: 'Vault của bạn',
    ownerPublic:
      'Khi chính bạn ký, giao dịch báo động mà người khác có thể gửi trở thành một lần điểm danh: nó huỷ mọi báo động và giữ vault lại với bạn. Đầu trang cho biết vault của bạn đang ở đâu.',
    transfersTitle: 'Các lần chuyển',
    noTransfers: 'Không có lần chuyển nào.',
    sent: 'Đã chuyển',
    failed: 'Thất\u00a0bại',
    failedHelp:
      'Chuyển thất bại nghĩa là token từ chối, chẳng hạn vì chủ vault đã chuyển token đi hoặc đã xoá allowance.',
    viewTx: 'Giao\u00a0dịch trên {name}',
  },
);
