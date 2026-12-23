import { expectAssignable, expectNotAssignable } from 'tsd';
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
