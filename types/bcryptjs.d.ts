declare module "bcryptjs" {
  export function hash(value: string, salt: string | number): Promise<string>;
  export function compare(value: string, hash: string): Promise<boolean>;
  export function hashSync(value: string, salt: string | number): string;
  export function compareSync(value: string, hash: string): boolean;
  export function genSalt(rounds?: number): Promise<string>;
  export function genSaltSync(rounds?: number): string;

  const bcrypt: {
    hash: typeof hash;
    compare: typeof compare;
    hashSync: typeof hashSync;
    compareSync: typeof compareSync;
    genSalt: typeof genSalt;
    genSaltSync: typeof genSaltSync;
  };

  export default bcrypt;
}
