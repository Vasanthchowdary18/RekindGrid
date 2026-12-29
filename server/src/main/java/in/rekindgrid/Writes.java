package in.rekindgrid;

import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class Writes {
    private final TransactionTemplate transactions;
    Writes(TransactionTemplate transactions) { this.transactions = transactions; }

    public <T> T run(Supplier<T> work) {
        for (int retry = 0; ; retry++) {
            try {
                return transactions.execute(status -> work.get());
            } catch (PessimisticLockingFailureException ex) {
                if (retry >= 2) throw new Problem(503,"BUSY");
                try {
                    Thread.sleep(ThreadLocalRandom.current().nextInt(10,60));
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new Problem(503,"BUSY");
                }
            }
        }
    }
}
