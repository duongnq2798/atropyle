import type { StoryId } from '@atropyle/circuits';
import { defineMessages } from '@/i18n/core';

/** `~` is a space where a line must not break (U+00A0), as in proof.messages.ts. */
const glue = (s: string): string => s.replaceAll('~', '\u00A0');

/**
 * What a break shows (WOW Pick 3), loaded with the Sabotage lab. The story of a counterexample comes from the circuits
 * package (story.ts): in English its own sentence, which the worker sends with the case, so every sentence keeps the
 * conditions the package checks against the counterexample; in Vietnamese VI_STORIES below, one per story.
 */
export const messages = defineMessages(
  {
    starting: 'Breaking gate {gate} of the copy…',
    searching: 'The copy is broken. Looking for a situation it gets wrong…',
    caughtTitle: 'Caught',
    caughtIn: 'found in {ms} ms',
    breaks: 'The rule it breaks:',
    alsoBreaks: 'Also breaks',
    caseTitle: 'The situation',
    caseStart: 'The plan starts in',
    caseCopy: 'The broken copy goes to',
    casePolicy: 'The real circuit goes to',
    signals: 'Signals: the broken copy raises {copy}; the real circuit raises {policy}.',
    signalNone: 'none',
    signalAlarm: 'alarm',
    signalCancel: 'cancel',
    signalRelease: 'release',
    unusedState: 'A state code no plan holds',
    notLifelike: 'A real plan never asks the circuit this exact situation; the proof checks it anyway.',
    redundantTitle: 'This break changes nothing; every rule still holds.',
    redundantBody: 'The broken copy answers like the real circuit in all {total} situations, checked in {seconds} s.',
    stopped: 'Stopped before every situation was checked. Break a gate again, or reset.',
    error: 'The check stopped with an error. Break the gate again to retry.',
    scanning: '{done} of {total} situations of the broken copy checked',
    failing: '{failing} of {total} situations break a rule.',
    failingSoFar: '{failing} situations break a rule so far.',
    holds: 'All {total} situations answer like the real circuit.',
    progressLabel: 'Check of the broken copy',
    details: 'For engineers',
    detailState: 'State code',
    detailInputs: 'Input bits',
    detailPath: 'Gates whose value changes in this case: {n}',
    liveCaught: 'Caught. {story}',
    liveRedundant: 'This break changes nothing; every rule still holds.',
    liveStopped: 'Stopped.',
    liveReset: 'Reset. The copy is intact again.',
  },
  {
    starting: 'Đang bẻ cổng {gate} của bản sao…',
    searching: glue('Bản sao đã hỏng. Đang tìm một trường~hợp nó trả~lời sai…'),
    caughtTitle: glue('Bắt~được'),
    caughtIn: glue('tìm~thấy sau {ms}~ms'),
    breaks: glue('Luật bị vi~phạm:'),
    alsoBreaks: glue('Cũng vi~phạm'),
    caseTitle: glue('Trường~hợp'),
    caseStart: glue('Kế~hoạch bắt~đầu ở'),
    caseCopy: glue('Bản sao hỏng chuyển~sang'),
    casePolicy: glue('Circuit thật chuyển~sang'),
    signals: 'Tín hiệu của bản sao hỏng: {copy}; của circuit thật: {policy}.',
    signalNone: 'không có',
    signalAlarm: glue('báo~động'),
    signalCancel: glue('huỷ báo~động'),
    signalRelease: glue('trao tài~sản'),
    unusedState: glue('Một mã trạng~thái không kế~hoạch nào giữ'),
    notLifelike: 'Một kế hoạch thật không bao giờ hỏi circuit đúng trường hợp này; bằng chứng vẫn kiểm nó.',
    redundantTitle: glue('Kiểu hỏng này không đổi gì; mọi luật vẫn đứng~vững.'),
    redundantBody: 'Bản sao hỏng trả lời giống circuit thật ở cả {total} trường hợp, kiểm trong {seconds} giây.',
    stopped: 'Đã dừng trước khi kiểm hết mọi trường hợp. Hãy bẻ lại một cổng, hoặc đặt lại.',
    error: 'Việc kiểm dừng vì lỗi. Hãy bẻ lại cổng để thử lại.',
    scanning: glue('Đã kiểm {done} trên {total} trường~hợp của bản~sao hỏng'),
    failing: '{failing} trên {total} trường hợp vi phạm một luật.',
    failingSoFar: 'Tới giờ có {failing} trường hợp vi phạm một luật.',
    holds: 'Cả {total} trường hợp đều trả lời giống circuit thật.',
    progressLabel: glue('Kiểm bản~sao hỏng'),
    details: glue('Dành cho kỹ~sư'),
    detailState: glue('Mã trạng~thái'),
    detailInputs: glue('Bit đầu~vào'),
    detailPath: glue('Số cổng đổi giá~trị trong trường~hợp này: {n}'),
    liveCaught: 'Bắt được. {story}',
    liveRedundant: 'Kiểu hỏng này không đổi gì; mọi luật vẫn đứng vững.',
    liveStopped: 'Đã dừng.',
    liveReset: 'Đã đặt lại. Bản sao lại nguyên vẹn.',
  },
);

/**
 * Every story of the circuits package (story.ts STORY_IDS) in Vietnamese, saying what its English sentence says.
 */
export const VI_STORIES: Readonly<Record<StoryId, string>> = {
  'inherit-while-alive': glue('Khi cổng này hỏng, người~thừa~kế có~thể nhận tài~sản ngay lúc bạn vẫn đang điểm~danh.'),
  'inherit-without-alarm': glue('Khi cổng này hỏng, người~thừa~kế có~thể nhận tài~sản khi chưa hề có báo~động.'),
  'inherit-during-recovery': glue(
    'Khi cổng này hỏng, người~thừa~kế có~thể nhận tài~sản trong lúc ví mới của bạn đang chờ khôi~phục.',
  ),
  'inherit-before-window': glue(
    'Khi cổng này hỏng, người~thừa~kế có~thể nhận tài~sản trước khi thời~gian báo~động kết~thúc.',
  ),
  'inherit-over-recovery': glue(
    'Khi cổng này hỏng, người~thừa~kế có~thể nhận tài~sản dù người~giám~hộ đã bỏ~phiếu cho một ví~khôi~phục.',
  ),
  'inherit-without-votes': glue(
    'Khi cổng này hỏng, người~thừa~kế có~thể nhận tài~sản khi chưa đủ người~giám~hộ xác~nhận.',
  ),
  'recover-while-alive': glue(
    'Khi cổng này hỏng, một ví~khôi~phục có~thể lấy vault của bạn ngay lúc bạn vẫn đang điểm~danh.',
  ),
  'recover-not-pending': glue(
    'Khi cổng này hỏng, một ví~khôi~phục có~thể lấy vault của bạn khi không có khôi~phục nào đang chờ.',
  ),
  'recover-before-window': glue(
    'Khi cổng này hỏng, một ví~khôi~phục có~thể lấy vault của bạn trước khi thời~gian báo~động kết~thúc.',
  ),
  'recover-without-votes': glue(
    'Khi cổng này hỏng, một ví~khôi~phục có~thể lấy vault của bạn khi chưa có sự đồng~ý của người~giám~hộ mà luật yêu~cầu.',
  ),
  'inherited-changes': glue('Khi cổng này hỏng, một vault đã thuộc~về người~thừa~kế có~thể đổi trạng~thái lần nữa.'),
  'recovered-changes': glue('Khi cổng này hỏng, một vault đã thuộc~về ví~khôi~phục có~thể đổi trạng~thái lần nữa.'),
  'released-signals': glue('Khi cổng này hỏng, một vault đã trao tài~sản vẫn có~thể phát tín~hiệu.'),
  'inherit-blocked': glue(
    'Khi cổng này hỏng, người~thừa~kế có~thể bị chặn ngoài: vault sẽ không trao cho họ khi thời~gian báo~động kết~thúc.',
  ),
  'recover-blocked': glue(
    'Khi cổng này hỏng, ví~khôi~phục có~thể bị chặn ngoài: vault sẽ không chuyển sang ví đó khi thời~gian báo~động kết~thúc.',
  ),
  'undefined-state': glue('Khi cổng này hỏng, vault của bạn có~thể rơi vào một trạng~thái mà luật không định~nghĩa.'),
  'alarm-while-alive': glue('Khi cổng này hỏng, báo~động có~thể nổi lên ngay trong giao~dịch mà bạn điểm~danh.'),
  'recovery-while-alive': glue(
    'Khi cổng này hỏng, một~lần khôi~phục có~thể bắt~đầu ngay trong giao~dịch mà bạn điểm~danh.',
  ),
  'checkin-ignored': glue('Khi cổng này hỏng, điểm~danh sẽ không đưa vault của bạn về trạng~thái Đang hoạt~động.'),
  'alarm-early': glue('Khi cổng này hỏng, báo~động có~thể nổi lên trước khi bạn bỏ lỡ đủ số~lần điểm~danh cho~phép.'),
  'recovery-without-votes': glue(
    'Khi cổng này hỏng, một~lần khôi~phục có~thể bắt~đầu khi chưa có sự đồng~ý của người~giám~hộ mà luật yêu~cầu.',
  ),
  'recovery-kept': glue(
    'Khi cổng này hỏng, một~lần khôi~phục có~thể vẫn chờ dù không có sự đồng~ý của người~giám~hộ mà luật yêu~cầu.',
  ),
  'alarm-silent': glue('Khi cổng này hỏng, báo~động sẽ im~lặng dù bạn đã bỏ lỡ đủ số~lần điểm~danh cho~phép.'),
  'alarm-cancelled': glue('Khi cổng này hỏng, báo~động có~thể bị huỷ dù bạn không điểm~danh.'),
  'recovery-ignored': glue('Khi cổng này hỏng, lần khôi~phục mà người~giám~hộ đã bỏ~phiếu sẽ không bắt~đầu.'),
  'recovery-cancelled': glue(
    'Khi cổng này hỏng, một~lần khôi~phục đang chờ có~thể bị huỷ dù bạn không điểm~danh và người~giám~hộ vẫn đồng~ý.',
  ),
  'release-signal-false': glue('Khi cổng này hỏng, circuit có~thể báo trao tài~sản dù vault chưa hề được trao.'),
  'release-signal-missing': glue('Khi cổng này hỏng, vault của bạn có~thể được trao mà không có tín~hiệu trao.'),
  'alarm-signal-missing': glue('Khi cổng này hỏng, báo~động có~thể bắt~đầu mà không có tín~hiệu báo~động.'),
  'alarm-signal-false': glue('Khi cổng này hỏng, tín~hiệu báo~động có~thể bật dù không có báo~động mới nào.'),
  'cancel-signal-missing': glue('Khi cổng này hỏng, báo~động có~thể kết~thúc mà không có tín~hiệu huỷ.'),
  'cancel-signal-false': glue('Khi cổng này hỏng, tín~hiệu huỷ có~thể bật dù không có báo~động nào bị huỷ.'),
  'recovery-becomes-alarm': glue(
    'Khi cổng này hỏng, một~lần khôi~phục đang chờ mà thiếu sự đồng~ý cần~có của người~giám~hộ sẽ biến~thành báo~động dù bạn không trễ~hạn, thay~vì đưa vault của bạn về trạng~thái Đang hoạt~động.',
  ),
  'unreachable-state': glue(
    'Khi cổng này hỏng, circuit sẽ trả~lời sai cho một mã trạng~thái mà không vault nào có~thể ở.',
  ),
};
