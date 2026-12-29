package in.rekindgrid;

import java.util.List;

public class Problem extends RuntimeException {
    final int status;
    final List<Integer> ids;

    public Problem(int status, String code) {
        this(status,code,List.of());
    }

    public Problem(int status, String code, List<Integer> ids) {
        super(code);
        this.status = status;
        this.ids = ids;
    }
}
