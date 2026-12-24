// Prints how many orders are paid. Run with: npm run report
const _ = require('lodash');
const orders = require('../data/orders.json');
const counts = _.countBy(Object.values(orders), (o) => (o.paid ? 'paid' : 'open'));
console.log(_.defaults(counts, { paid: 0, open: 0 }));
