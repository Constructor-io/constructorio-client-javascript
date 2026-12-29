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
