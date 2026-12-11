import { compile, match, validateRoute } from '@cookbook/pathkit';

try {
  validateRoute('/users/{id:unknown}');
} catch (error) {
  console.error('Invalid route pattern:', error);
}

try {
  // Input from outside the code, such as a form, is typed as a plain string.
  const input: string = 'abc';
  const userPath = compile('/users/{id:int}' as string);

  userPath({ id: input });
} catch (error) {
  console.error('Invalid compile params:', error);
}

const result = match('/users/{id:int}')('/users/abc');

if (!result.match) {
  console.log({ status: 404, body: 'Not found' });
}
