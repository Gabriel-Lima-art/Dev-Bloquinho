import { TransformFnParams } from 'class-transformer';

/** Remove espaços das pontas quando o valor é string; mantém outros tipos para a validação rejeitar. */
export const apararTexto = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Apara cada item string de um array; itens não-string seguem intactos para a validação rejeitar. */
export const apararTags = ({ value }: TransformFnParams): unknown =>
  Array.isArray(value)
    ? value.map((item: unknown) => (typeof item === 'string' ? item.trim() : item))
    : value;
