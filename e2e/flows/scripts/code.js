// Reads the newest 6-digit sign-in code sent to EMAIL from the e2e Mailpit inbox.
var MAILPIT = 'http://127.0.0.1:55324/api/v1';
var code = null;
for (var i = 0; i < 50 && !code; i++) {
  var found = json(http.get(MAILPIT + '/search?query=' + encodeURIComponent('to:' + EMAIL)).body).messages;
  if (found && found.length > 0) {
    var msg = json(http.get(MAILPIT + '/message/' + found[0].ID).body);
    var match = (msg.Text || msg.HTML || '').match(/\b(\d{6})\b/);
    if (match) code = match[1];
  }
}
if (!code) throw new Error('No sign-in code emailed to ' + EMAIL);
output.code = code;
