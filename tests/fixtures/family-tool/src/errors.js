function handle(err) {
  if (err.response && err.response.data.code === 'plan_seat_limit') {
    console.log('Seat limit reached. Upgrade your plan.');
  }
}
module.exports = { handle };
