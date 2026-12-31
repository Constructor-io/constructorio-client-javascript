import { expectAssignable, expectNotAssignable, expectType } from 'tsd';
import ConstructorIO from '../constructorio';
import { ConstructorClientOptions, FilterExpression } from '../index';

expectAssignable<FilterExpression>({
  or: [
    {
      and: [
        {
          name: 'group_id',
          value: 'electronics-group-id',
        },
        {
          name: 'Price',
          range: ['-inf', 200],
        },
      ],
    },
    {
      and: [
        {
          name: 'Type',
          value: 'Laptop',
        },
        {
          not: {
            name: 'Price',
            range: [800, 'inf'],
          },
        },
      ],
    },
  ],
});

expectAssignable<ConstructorClientOptions>({ apiKey: 'key', consent: false });
expectNotAssignable<ConstructorClientOptions>({ apiKey: 'key', consent: 'false' });

declare const client: ConstructorIO;

expectType<void>(client.setClientOptions({ consent: true }));
