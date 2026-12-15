-- จุฬา: points are back. The "QR รับแต้ม" buttons show the reward-card point QR codes of LINE OA @378vocgx again
-- (printable point QR 1, 2 and 3 from LINE OA Manager). The wheel gives at most 3 points, so there is no 4-point link.
update public.spin_branch_line set
  oa = '@378vocgx',
  q1 = 'https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=EC025A9B683CF61B6554B1060DBF4AAE',
  q2 = 'https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=E50AC2BBF78C838D556145485744FD8B',
  q3 = 'https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=E50AC2BBF78C838DCA942B2820565DF9',
  q4 = null,
  updated_at = now()
where branch_id = 'chula';
