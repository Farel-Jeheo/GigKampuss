import { useEffect, useState } from 'react';
import { DatabaseSchema } from '../types';
import { getDatabase, subscribeDatabase } from './database';
import { runTimeBasedSweeps } from './businessLogic';

export function useDatabase(): DatabaseSchema {
  const [db, setDb] = useState<DatabaseSchema>(() => getDatabase());

  useEffect(() => {
    runTimeBasedSweeps();
    const unsub = subscribeDatabase(() => {
      setDb(getDatabase());
    });
    const timer = setInterval(() => {
      runTimeBasedSweeps();
    }, 30000);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, []);

  return db;
}
