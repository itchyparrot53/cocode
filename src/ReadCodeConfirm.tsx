import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Button,
} from "@chakra-ui/react";
import { useRef } from "react";

export type ReadCodeConfirmProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

/** Dialog for the "read the code" button when it clears the editor. */
function ReadCodeConfirm({ isOpen, onClose, onConfirm }: ReadCodeConfirmProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog
      isOpen={isOpen}
      leastDestructiveRef={cancelRef}
      onClose={onClose}
    >
      <AlertDialogOverlay>
        <AlertDialogContent>
          <AlertDialogHeader letterSpacing="-0.02em">
            Replace this pad?
          </AlertDialogHeader>

          <AlertDialogBody color="muted">
            Loading the example code replaces everything in this pad, for
            everyone editing it.
          </AlertDialogBody>

          <AlertDialogFooter>
            <Button ref={cancelRef} variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="red" rounded="full" onClick={onConfirm} ml={3}>
              Replace
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogOverlay>
    </AlertDialog>
  );
}

export default ReadCodeConfirm;
