import { printParseErrorCode, visit } from 'jsonc-parser';
import { t } from '../i18n';

const reasons = {
  InvalidSymbol: '无法识别的符号，属性名和字符串需使用双引号',
  InvalidNumberFormat: '数字格式不正确',
  PropertyNameExpected: '缺少用双引号包裹的属性名',
  ValueExpected: '缺少 JSON 值',
  ColonExpected: '属性名后缺少冒号 :',
  CommaExpected: '相邻的属性或数组元素之间缺少逗号 ,',
  CloseBraceExpected: '对象缺少右花括号 }',
  CloseBracketExpected: '数组缺少右方括号 ]',
  EndOfFileExpected: 'JSON 结束后有多余内容',
  InvalidCommentToken: 'JSON 不允许注释',
  UnexpectedEndOfComment: 'JSON 不允许注释',
  UnexpectedEndOfString: '字符串缺少结束双引号',
  UnexpectedEndOfNumber: '数字不完整',
  InvalidUnicode: 'Unicode 转义需要四位十六进制数字',
  InvalidEscapeCharacter: '字符串中的转义字符无效',
  InvalidCharacter: '字符串包含未转义的控制字符',
  '<unknown ParseErrorCode>': 'JSON 语法错误',
};

export type JsonIssue = { line: number; offset: number; message: string };

// Run diagnostics only when strict JSON.parse fails. Report the first cause, not recovery errors.
export function diagnoseJson(source: string): JsonIssue {
  let offset = 0;
  let reason = 'JSON 语法错误';
  try {
    let found = false;
    visit(source, {
      onError(code, position) {
        if (found) return;
        found = true;
        offset = position;
        reason = reasons[printParseErrorCode(code)];
        if (source[position] === '}' || source[position] === ']') {
          const previous = source.slice(0, position).trimEnd();
          if (previous.endsWith(',')) {
            offset = previous.length - 1;
            reason = '最后一项后不能有逗号';
          }
        }
      },
    }, { disallowComments: true, allowTrailingComma: false });
  } catch (error) {
    if (error instanceof RangeError) reason = 'JSON 嵌套层级过深';
  }
  const line = source.slice(0, offset).split('\n').length;
  const column = offset - source.lastIndexOf('\n', offset - 1);
  return { line, offset, message: t('第 {0} 行，第 {1} 列：{2}', { 0: line, 1: column, 2: t(reason) }) };
}
