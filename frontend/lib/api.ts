export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4021";

// Hedera's native tx id format is "0.0.7162784@1785130799.677459506"
// (account@seconds.nanos); HashScan's URL path uses dashes for the "@" and
// the seconds/nanos separator, but keeps the account id's own dots intact:
// "0.0.7162784-1785130799-677459506".
export const hashscanTx = (transaction: string): string => {
  const [accountId, timestamp] = transaction.split("@");
  return `https://hashscan.io/testnet/transaction/${accountId}-${timestamp.replace(".", "-")}`;
};

export const hashscanTopic = (topicId: string): string =>
  `https://hashscan.io/testnet/topic/${topicId}`;

export const hashscanAccount = (accountId: string): string =>
  `https://hashscan.io/testnet/account/${accountId}`;

export const formatHbar = (tinybar: string | number, digits = 4): string =>
  `${(Number(tinybar) / 1e8).toFixed(digits)} HBAR`;
