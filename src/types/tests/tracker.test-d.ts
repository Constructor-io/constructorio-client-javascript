import { expectError, expectType } from 'tsd';
import Tracker from '../tracker';

declare const tracker: Tracker;

// Related search click: exactly one origin context
expectType<true | Error>(tracker.trackRelatedSearchClick({ relatedSearchTerm: 'red shirts', searchTerm: 'shirts' }));
expectType<true | Error>(tracker.trackRelatedSearchClick({
  relatedSearchTerm: 'red shirts',
  filterName: 'group_id',
  filterValue: 'shirts',
}));
expectError(tracker.trackRelatedSearchClick({
  relatedSearchTerm: 'red shirts',
  searchTerm: 'shirts',
  filterName: 'group_id',
  filterValue: 'shirts',
}));
expectError(tracker.trackRelatedSearchClick({ relatedSearchTerm: 'red shirts', filterName: 'group_id' }));
expectError(tracker.trackRelatedSearchClick({ relatedSearchTerm: 'red shirts' }));

// Related browse click: exactly one origin context
expectType<true | Error>(tracker.trackRelatedBrowseClick({
  relatedFilterName: 'group_id',
  relatedFilterValue: 'red-shirts',
  searchTerm: 'shirts',
}));
expectType<true | Error>(tracker.trackRelatedBrowseClick({
  relatedFilterName: 'group_id',
  relatedFilterValue: 'red-shirts',
  filterName: 'group_id',
  filterValue: 'shirts',
}));
expectError(tracker.trackRelatedBrowseClick({
  relatedFilterName: 'group_id',
  relatedFilterValue: 'red-shirts',
  searchTerm: 'shirts',
  filterName: 'group_id',
  filterValue: 'shirts',
}));
expectError(tracker.trackRelatedBrowseClick({
  relatedFilterName: 'group_id',
  relatedFilterValue: 'red-shirts',
  filterValue: 'shirts',
}));
expectError(tracker.trackRelatedBrowseClick({ relatedFilterName: 'group_id', relatedFilterValue: 'red-shirts' }));

// conversionLocation accepts only the values the API accepts for `conversion_location`
expectType<true | Error>(tracker.trackConversion('term', { itemId: 'item-id', conversionLocation: 'plp' }));
expectType<true | Error>(tracker.trackConversion('term', { itemId: 'item-id', conversionLocation: 'pdp' }));
expectError(tracker.trackConversion('term', { itemId: 'item-id', conversionLocation: 'PLP' }));
expectError(tracker.trackConversion('term', { itemId: 'item-id', conversionLocation: '' }));

const quizConversion = {
  quizId: 'coffee-quiz',
  quizVersionId: '1231244',
  quizSessionId: '3123',
  itemId: 'item-id',
};

expectType<true | Error>(tracker.trackQuizConversion({ ...quizConversion, conversionLocation: 'plp' }));
expectType<true | Error>(tracker.trackQuizConversion({ ...quizConversion, conversionLocation: 'pdp' }));
expectError(tracker.trackQuizConversion({ ...quizConversion, conversionLocation: 'checkout' }));
